import { useCallback } from "react";
import { useSnackbar } from "notistack";
import { userService } from "../services/userService";
import { useProgressiveFetch } from "./useProgressiveFetch";
import { getUserStatus } from "../utils/userHelpers";

export const useUsers = () => {
    const { enqueueSnackbar } = useSnackbar();

    const notify = useCallback((msg, variant = "success") => {
        enqueueSnackbar(msg, { variant });
    }, [enqueueSnackbar]);

    const handleError = useCallback((err, fallback = "Error inesperado") => {
        enqueueSnackbar(err.friendlyMessage || fallback, { variant: "error" });
    }, [enqueueSnackbar]);

    const fetchFn = useCallback((page, size) => userService.getAllUsers(page, size), []);

    const { data: users, loading, isSyncing, error, refetch: fetchUsers, patchItem } = useProgressiveFetch(fetchFn);

    const createUser = async (formData) => {
        const res = await userService.createUser(formData);
        await fetchUsers();
        if (res?.activationEmailSent === false) {
            notify("Usuario creado, pero no se ha podido enviar el email de activación.", "warning");
        } else {
            notify("Usuario creado correctamente");
        }
    };

    const updateAndToggleUser = async (userId, formData, shouldToggle) => {
        await userService.updateUser(userId, formData);
        if (shouldToggle) {
            await userService.toggleUserActive(userId);
        }
        await fetchUsers();
        notify("Usuario actualizado correctamente");
    };

    const deactivateUser = async (userId, reassignEmail, pendingEdits) => {
        if (pendingEdits) {
            await userService.updateUser(userId, pendingEdits);
            // The edits are saved: reflect them in the list even if the deactivation fails.
            patchItem(userId, pendingEdits);
        }
        await userService.deactivateUser(userId, reassignEmail);
        await fetchUsers();
        notify("Usuario desactivado correctamente");
    };

    const activeUsers   = users.filter(u => getUserStatus(u) === "ACTIVE");
    const inactiveUsers = users.filter(u => getUserStatus(u) !== "ACTIVE");

    return {
        users,
        activeUsers,
        inactiveUsers,
        loading,
        isSyncing,
        error,
        retry: fetchUsers,
        createUser,
        deactivateUser,
        handleError,
        updateAndToggleUser
    };
};
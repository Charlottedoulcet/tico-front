export const getRole = (user) => {
    if (!user) return "EMPLOYEE";
    const role = Array.isArray(user.roles) ? user.roles[0] : user.role;
    return role?.replace("ROLE_", "") || "EMPLOYEE";
};

export const getUserStatus = (user) => {
    if (user?.deactivated) return "DEACTIVATED";
    return user?.isActive ? "ACTIVE" : "PENDING";
};

export const USER_STATUS_CHIP = {
    ACTIVE: { label: "Activo", bgcolor: "status.closed.bg", color: "status.closed.text" },
    DEACTIVATED: { label: "Inactivo", bgcolor: "priority.urgent.bg", color: "error.main" },
    PENDING: { label: "Pendiente de activación", bgcolor: "background.default", color: "text.mid" },
};

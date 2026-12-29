import { useState, useEffect, useCallback } from "react";
import { labelService } from "../services/labelService";
import { ticketService } from "../services/ticketService";
import { useSnackbar } from "notistack";

export const useTicketAttributes = ({ ticket, onRefresh }) => {
    const [formData, setFormData] = useState({
        priority: ticket?.priority || "MEDIUM",
        labels: ticket?.labels || [],
    });
    const [availableLabels, setAvailableLabels] = useState([]);
    const [labelsError, setLabelsError] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const { enqueueSnackbar } = useSnackbar();

    useEffect(() => {
        const controller = new AbortController();
        labelService.getActiveLabels()
            .then(data => {
                if (!controller.signal.aborted)
                    setAvailableLabels(data);
            })
            .catch(() => {
                if (!controller.signal.aborted) setLabelsError(true);
            });
        return () => controller.abort();
    }, []);

    const resetForm = useCallback(() => {
            if (!ticket) return;
                setFormData({
                    priority: ticket.priority || "MEDIUM",
                    labels: ticket.labels || [],
                });
        }, [ticket]);

        // Inicializa/reinicia el formulario cuando cambia el ticket, ajustado
        // durante el render en vez de en un efecto. `resetForm` se mantiene
        // exportado porque también lo usan los consumidores (p. ej. al
        // cancelar una edición).
        const [prevTicket, setPrevTicket] = useState(ticket);
        if (ticket !== prevTicket) {
            setPrevTicket(ticket);
            resetForm();
        }

    const addLabel = (name) => {
        setFormData(prev => {
            const hasLabel = prev.labels.some(l => (typeof l === "object" ? l.name : l) === name);
            if (hasLabel) return prev;
            const fullLabel = availableLabels.find(l => l.name === name) || name;  
            return { ...prev, labels: [...prev.labels, fullLabel] };
        });
    };

    const removeLabel = (name) => {
        setFormData(prev => ({
            ...prev,
            labels: prev.labels.filter(l => (typeof l === "object" ? l.name : l) !== name),
        }));
    };

    const confirmUpdate = async () => {
        setIsUpdating(true);
        let failed = false;
        try {
            const promises = [];

            if (formData.priority !== ticket.priority) {
                promises.push(ticketService.changePriority(ticket.id, formData.priority));
            }

            const currentNames = ticket.labels.map(l => typeof l === "object" ? l.name : l);
            const formNames = formData.labels.map(l => typeof l === "object" ? l.name : l);

            const labelsToAddIds = formNames
                .filter(n => !currentNames.includes(n))
                .map(n => availableLabels.find(al => al.name === n)?.id);
            if (labelsToAddIds.some(id => id === undefined)) failed = true;
            // One call per label: assignLabels uses Promise.all inside, so a single
            // call with several ids would settle before its other requests finish.
            labelsToAddIds
                .filter(id => id !== undefined)
                .forEach(id => promises.push(ticketService.assignLabels(ticket.id, [id])));

            ticket.labels
                .filter(l => !formNames.includes(typeof l === "object" ? l.name : l))
                .forEach(l => {
                    const id = typeof l === "object" ? l.id : availableLabels.find(al => al.name === l)?.id;
                    if (id === undefined) failed = true;
                    else promises.push(ticketService.removeLabel(ticket.id, id));
                });

            const results = await Promise.allSettled(promises);
            if (results.some(r => r.status === "rejected")) failed = true;

            try {
                // fetchTicket reports a failed refresh with `false` instead of rejecting.
                if ((await onRefresh?.()) === false) failed = true;
            } catch {
                failed = true;
            }

            if (failed) {
                enqueueSnackbar("No se han podido guardar todos los cambios.", { variant: "error" });
            } else {
                enqueueSnackbar("Atributos actualizados con éxito", { variant: "success" });
            }
        } finally {
            setIsUpdating(false);
        }
    };

    return { formData, setFormData, availableLabels, labelsError, isUpdating, addLabel, removeLabel, confirmUpdate, resetForm };
};
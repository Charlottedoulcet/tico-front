import { useState, useCallback, useEffect, useRef } from "react";

export const useLabelForm = ({ mode = "create", onSuccess, onError }) => {
    const [name, setName] = useState("");
    const [color, setColor] = useState("#f28a2e");
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});
    const [isSuccess, setIsSuccess] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const submittingRef = useRef(false);

    const closeTimerRef = useRef(null);

    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            clearTimeout(closeTimerRef.current);
        };
    }, []);

    const cancelClose = useCallback(() => clearTimeout(closeTimerRef.current), []);

    const reset = useCallback(() => {
        cancelClose();
        setName("");
        setColor("#f28a2e");
        setError("");
        setFieldErrors({});
        setIsSuccess(false);
    }, [cancelClose]);

    const load = useCallback((label) => {
        setName(label.name);
        setColor(label.color);
        setError("");
        setFieldErrors({});
    }, []);

    const handleSubmit = useCallback(async (onClose, labelRef) => {
        if (submittingRef.current) return;
        submittingRef.current = true;
        setIsSubmitting(true);
        try {
            if (mode === "create") {
                await onSuccess({ name: name.trim(), color });
                if (!mountedRef.current) return;
                setIsSuccess(true);
                closeTimerRef.current = setTimeout(onClose, 1500);
            } else {
                await onSuccess(labelRef, name.trim(), color);
                onClose();
            }
        } catch (err) {
            const errores = err?.response?.data?.errores;
            if (errores && typeof errores === "object" && Object.keys(errores).length > 0) {
                setError("");
                setFieldErrors(errores);
            } else {
                const msg = err.friendlyMessage || (mode === "create"
                    ? "No se pudo crear la etiqueta"
                    : "No se pudo actualizar la etiqueta");
                setFieldErrors({});
                setError(msg);
            }
            onError?.(err);
        } finally {
            submittingRef.current = false;
            if (mountedRef.current) setIsSubmitting(false);
        }
    }, [mode, name, color, onSuccess, onError]);

    return { name, setName, color, setColor, error, setError, fieldErrors, setFieldErrors, isSuccess, isSubmitting, load, cancelClose, reset, handleSubmit };
};
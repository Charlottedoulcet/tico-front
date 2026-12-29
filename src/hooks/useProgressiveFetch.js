import { useState, useEffect, useCallback, useRef } from 'react';
import { useSnackbar } from 'notistack';
export const useProgressiveFetch = (fetchFn, pageSize = 20) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isSyncing, setIsSyncing] = useState(false);
    const [error, setError] = useState(false);
    const { enqueueSnackbar } = useSnackbar();
    // Incremented by every new run and on cleanup; a run is stale once it no longer matches.
    const runIdRef = useRef(0);
    const fetchAllData = useCallback(async (options) => {
        // Silent runs keep the current data and the loading/error state until new data arrives.
        const silent = options?.silent === true;
        // Quiet runs leave error reporting to the caller.
        const quiet = options?.quiet === true;
        const runId = ++runIdRef.current;
        const isStale = () => runIdRef.current !== runId;
        let currentPage = 0;
        let hasMore = true;
        let accumulatedData = [];
        setIsSyncing(true);
        if (!silent) {
            setLoading(true);
            setError(false);
            setData([]);
        }
        try {
            while (hasMore) {
                const newBatch = await fetchFn(currentPage, pageSize);
                if (isStale()) return;
                if (!newBatch || !Array.isArray(newBatch) || newBatch.length === 0) {
                    hasMore = false;
                    break;
                }
                accumulatedData = [...accumulatedData, ...newBatch];
                if (!silent) setData(accumulatedData);
                if (currentPage === 0) {
                    setLoading(false);
                }
                if (newBatch.length < pageSize) {
                    hasMore = false;
                } else {
                    currentPage++;
                }
            }
            // A silent run publishes the new list only once every batch has arrived.
            if (silent) setData(accumulatedData);
        } catch (err) {
            if (isStale()) return;
            if (!silent) {
                setData([]);
                setError(true);
            }
            if (!quiet) {
                enqueueSnackbar(err.friendlyMessage || "Error al sincronizar datos en segundo plano", { variant: "error" });
            }
            hasMore = false;
        } finally {
            if (!isStale()) {
                setLoading(false);
                setIsSyncing(false);
            }
        }
    }, [fetchFn, enqueueSnackbar, pageSize]);
    
    const cancelRun = useCallback(() => { runIdRef.current++; }, []);

    // Carga progresiva al montar / cuando cambia fetchFn: efecto legítimo de
    // sincronización con el backend, no estado derivado.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchAllData();
        return cancelRun;
    }, [fetchAllData, cancelRun]);
    return { data, loading, isSyncing, error, refetch: fetchAllData };
};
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
    // Saved changes by item id, applied to every list the running fetch publishes so later pages cannot undo them.
    const patchesRef = useRef(new Map());
    const withPatches = useCallback((list) => list.map(
        (item) => (patchesRef.current.has(item.id) ? { ...item, ...patchesRef.current.get(item.id) } : item)
    ), []);
    const fetchAllData = useCallback(async (options) => {
        // Silent runs keep the current data and the loading/error state until new data arrives.
        const silent = options?.silent === true;
        const runId = ++runIdRef.current;
        const isStale = () => runIdRef.current !== runId;
        // A new run reads the server state, which already includes earlier saved changes.
        patchesRef.current = new Map();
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
                if (!silent) setData(withPatches(accumulatedData));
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
            if (silent) setData(withPatches(accumulatedData));
        } catch (err) {
            if (isStale()) return;
            if (!silent) {
                setData([]);
                setError(true);
            }
            enqueueSnackbar(err.friendlyMessage || "Error al sincronizar datos en segundo plano", { variant: "error" });
            hasMore = false;
        } finally {
            if (!isStale()) {
                setLoading(false);
                setIsSyncing(false);
            }
        }
    }, [fetchFn, enqueueSnackbar, pageSize, withPatches]);
    
    const patchItem = useCallback((id, changes) => {
        patchesRef.current.set(id, { ...patchesRef.current.get(id), ...changes });
        setData(withPatches);
    }, [withPatches]);

    const cancelRun = useCallback(() => { runIdRef.current++; }, []);

    // Carga progresiva al montar / cuando cambia fetchFn: efecto legítimo de
    // sincronización con el backend, no estado derivado.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchAllData();
        return cancelRun;
    }, [fetchAllData, cancelRun]);
    return { data, loading, isSyncing, error, refetch: fetchAllData, patchItem };
};

// Loads one server page (or any single async result). Only the latest run may publish its outcome.
// A previous result is kept while a newer request loads (`pending` is then true). If a request fails, `failed` stays true
// until a request succeeds, so callers show the error (also while a retry is pending) instead of an old result.
export const useServerFetch = (fetchFn) => {
    const [result, setResult] = useState(null);
    // The request that produced `result`.
    const [resultOf, setResultOf] = useState(null);
    const [failed, setFailed] = useState(false);
    const { enqueueSnackbar } = useSnackbar();
    const runIdRef = useRef(0);
    const run = useCallback(async () => {
        const runId = ++runIdRef.current;
        try {
            const res = await fetchFn();
            if (runIdRef.current !== runId) return;
            setResult(res);
            setResultOf(() => fetchFn);
            setFailed(false);
        } catch (err) {
            if (runIdRef.current !== runId) return;
            setFailed(true);
            enqueueSnackbar(err.friendlyMessage || "Error al cargar los datos", { variant: "error" });
        }
    }, [fetchFn, enqueueSnackbar]);
    const cancelRun = useCallback(() => { runIdRef.current++; }, []);
    useEffect(() => {
        // Syncs with the backend when the request changes; state is set after the await.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        run();
        return cancelRun;
    }, [run, cancelRun]);
    // True while `result` still belongs to an earlier request (other page, search or sort).
    const pending = resultOf !== fetchFn && !failed;
    return { result, pending, loading: result === null && !failed, error: result === null && failed, failed, refetch: run };
};

import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { Box, Typography, IconButton, Badge, Button, Menu, MenuItem, Breadcrumbs, CircularProgress, Alert } from "@mui/material";
import { Notifications as NotificationsIcon } from "@mui/icons-material";
import { useNavigate } from "react-router-dom"; 
import { notificationService } from "../../services/notificationService";
import { formatTime } from "../../utils/formatTime";
import BreadcrumbItem from "../common/BreadcrumbItem";
import { useInfiniteScroll } from "../../hooks/useInfiniteScroll";
import InfiniteScrollFooter from "../common/InfiniteScrollFooter";
import LoadError from "../common/LoadError";

const TopBar = ({ breadcrumbs = [] }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false); 
  const [hasMore, setHasMore] = useState(true);
  const { page, handleScroll, scrollRef, canScroll, isAtBottom } = useInfiniteScroll(loading, hasMore && !loadError, notifications);

  const navigate = useNavigate();
  const open = Boolean(anchorEl);

  const handleClick = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const handleReadAndGo = async (notificacion) => {
    handleClose();
    try {
        const result = await notificationService.markAsRead(notificacion.id);
        reloadRangeRef.current = true;
        // An already-read 404 changed nothing here: the count is already right.
        if (!notificacion.read && !result?.alreadyRead) setUnreadCount(prev => prev > 0 ? prev - 1 : 0);
        setNotifications(prev => prev.map(n =>
            n.id === notificacion.id ? { ...n, read: true } : n
        ));
    } catch {
        setError("No se pudo marcar la notificación como leída.");
    }
    navigate(`/detail-ticket/${notificacion.ticketId}`);
};

  // Refs para poder consultar loading/hasMore "en fresco" dentro del
  // callback sin tener que listarlos como dependencias (eso recrearía la
  // función en cada fetch y retrigger el efecto que la llama). Se
  // sincronizan en un efecto: los refs no deben mutarse durante el render.
  const loadingRef = useRef(loading);
  const hasMoreRef = useRef(hasMore);
  const notificationsRef = useRef(notifications);
  // Set after a mark-as-read: the server offsets have shifted, so the next
  // page request reloads the whole loaded range instead of appending.
  const reloadRangeRef = useRef(false);
  // Identifies the latest pagination request, so an aborted one cannot clear
  // the in-flight state of its replacement.
  const requestIdRef = useRef(0);
  // Menu scroll metrics taken just before items are added at the top.
  const scrollSnapshotRef = useRef(null);
  useEffect(() => {
    loadingRef.current = loading;
    hasMoreRef.current = hasMore;
    notificationsRef.current = notifications;
  }, [loading, hasMore, notifications]);

  useLayoutEffect(() => {
    const snapshot = scrollSnapshotRef.current;
    scrollSnapshotRef.current = null;
    const node = scrollRef.current;
    if (snapshot && node && snapshot.top > 0) {
      node.scrollTop = snapshot.top + (node.scrollHeight - snapshot.height);
    }
  }, [notifications, scrollRef]);

  const fetchNotificationsPagination = useCallback(async (currentPage, signal) => {
    if (loadingRef.current || !hasMoreRef.current) return;
    const requestId = ++requestIdRef.current;
    loadingRef.current = true;
    setLoading(true);
    setLoadError(false);
    try {
      const reload = reloadRangeRef.current && currentPage > 0;
      const size = reload ? (currentPage + 1) * 10 : 10;
      const data = await notificationService.getPaginatedNotifications(reload ? 0 : currentPage, size, signal);
      if (requestIdRef.current !== requestId) return;
      setUnreadCount(data?.totalUnread ?? 0);
      const items = data?.content ?? [];
      if (reload) {
        reloadRangeRef.current = false;
        setNotifications(items);
        setHasMore(items.length === size);
        return;
      }
      setNotifications((prev) => {
        const existingIds = new Set(prev.map(n => n.id));
        const unique = items.filter(n => !existingIds.has(n.id));
        return [...prev, ...unique];
      });
      setHasMore(items.length === 10);
    } catch (error) {
      if (error.name === 'CanceledError') return;
      setLoadError(true);
    } finally {
      if (requestIdRef.current === requestId) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, []);

  // Release the in-flight guard so the next effect run (e.g. StrictMode's
  // re-run) can start its own request; the aborted one becomes stale.
  const releaseInFlight = useCallback(() => {
    requestIdRef.current += 1;
    loadingRef.current = false;
  }, []);

  const pollNotifications = useCallback(async () => {
    if (loadingRef.current) return;
    // Share the in-flight state with pagination so all fetches are serialized.
    loadingRef.current = true;
    setLoading(true);
    try {
      const data = await notificationService.getPaginatedNotifications(0, 10);
      const existingIds = new Set(notificationsRef.current.map(n => n.id));
      const added = (data?.content ?? []).filter(n => !existingIds.has(n.id));
      setUnreadCount(data?.totalUnread ?? 0);
      if (added.length === 0) return;
      const node = scrollRef.current;
      scrollSnapshotRef.current = node ? { top: node.scrollTop, height: node.scrollHeight } : null;
      setNotifications(prev => {
        const ids = new Set(prev.map(n => n.id));
        return [...added.filter(n => !ids.has(n.id)), ...prev];
      });
    } catch {
      // A failed poll is ignored until the next tick.
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [scrollRef]);

  const handleMarkAllAsRead = async () => {
    setError(""); 
    const prevCount = unreadCount; 
    const prevNotifications = notifications;
    setUnreadCount(0); 
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));

    try {
      await notificationService.markAllAsRead();
    } catch {
      setUnreadCount(prevCount);
      setNotifications(prevNotifications);
      setError("Error del servidor. No se han podido marcar.");
      }
  };

  // Cargar notificaciones al montar / cambiar de página es un efecto de
  // sincronización con el backend legítimo (fetch-on-change).
  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchNotificationsPagination(page, controller.signal);
    return () => {
      controller.abort();
      releaseInFlight();
    };
  }, [page, fetchNotificationsPagination, releaseInFlight]);

  useEffect(() => {
    let intervalId = null;
    const stop = () => {
      clearInterval(intervalId);
      intervalId = null;
    };
    const start = () => {
      intervalId = setInterval(pollNotifications, 60000);
    };
    const handleVisibility = () => {
      stop();
      if (!document.hidden) {
        pollNotifications();
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pollNotifications]);

  return (
    <Box 
      component="nav" 
      aria-label="Barra superior y notificaciones"
      sx={{ 
        display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", py: 1.5, 
        px: 4, bgcolor: "background.paper", borderBottom: "1px solid", borderColor: "border.soft"}}
    >
      <Breadcrumbs aria-label="breadcrumb" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
        {breadcrumbs.map((crumb, index) => (
          <BreadcrumbItem key={index} crumb={crumb} isLast={index === breadcrumbs.length - 1} />
        ))}
      </Breadcrumbs>
      <Box sx={{ flexShrink: 0 }}>
        <IconButton 
          onClick={handleClick} 
          aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} sin leer` : "Notificaciones"}
          aria-controls={open ? 'notifications-menu' : undefined} 
          aria-haspopup="true" 
          aria-expanded={open ? 'true' : undefined}
        >
          <Badge badgeContent={unreadCount} color="error">
            <NotificationsIcon sx={{ color: "text.mid", fontSize: 24 }} />
          </Badge>
        </IconButton>
        <Menu
          id="notifications-menu"
          anchorEl={anchorEl}
          open={open}
          onClose={handleClose}
          slotProps={{
            paper: {
            ref: scrollRef,  
            elevation: 3, onScroll: handleScroll,
            // MUI Menu closes on Tab, which would make the "Marcar todo" button unreachable.
            onKeyDownCapture: (e) => { if (e.key === "Tab") e.stopPropagation(); },
            sx: { mt: 1.5, minWidth: 300, maxWidth: "min(450px, calc(100vw - 32px))", maxHeight: 400, overflowY: "auto", borderRadius: 2 }
          }}}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          <Box sx={{ px: 2, py: 2, borderBottom: '1px solid', borderColor: 'border.soft', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
             <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '14px', color: 'text.primary' }}>Notificaciones</Typography>
             {unreadCount > 0 && (
               <Button
                 size="small"
                 onClick={handleMarkAllAsRead}
                 sx={{ px: 2, minWidth: 0, textTransform: 'none', color: 'primary.main', fontWeight: 600, fontSize: '11px', '&:hover': { textDecoration: 'underline' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }}
               >
                 Marcar todo como leído
               </Button>
             )}
          </Box>
          {error && (
            <Box sx={{ px: 2, pt: 2 }}>
               <Alert severity="error" sx={{ fontSize: 13 }}>
                 {error}
               </Alert>
            </Box>
          )}
          {notifications.length > 0 ? (
            notifications.map((notif) => (
              <MenuItem key={notif.id}  onClick={() => handleReadAndGo(notif)} sx={{ py: 1.5, borderBottom: '1px solid', borderColor: 'border.soft'}}>
                <Box sx={{ width: '100%', overflow: 'hidden', minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: notif.read ? 400 : 700, color: notif.read ? 'text.secondary' : 'text.primary' ,
                    whiteSpace: 'normal', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textOverflow: 'ellipsis'
                  }}>
                    {notif.content}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.subtle', display: 'block', mt: 0.5 }}>
                    {formatTime(notif.createdAt)}
                  </Typography>
                </Box>
              </MenuItem>
            ))
          ) : !loadError && (
             <Box sx={{ p: 3, textAlign: 'center' }}>
                <Typography variant="body2" sx={{ color: 'text.subtle' }}>
                   No hay notificaciones sin leer
                </Typography>
             </Box>
          )}
          {loadError && (
            <LoadError minHeight="120px" onRetry={() => fetchNotificationsPagination(page)} />
          )}
          <InfiniteScrollFooter
              loading={loading}
              hasMore={hasMore}
              isEmpty={notifications.length === 0} 
              scrollText="↓ Cargar más notificaciones" 
              endText="— Estás al día —" 
          />
          {canScroll && !isAtBottom && (
             <Box sx={{ 
                 position: 'sticky', 
                 bottom: 0, 
                 bgcolor: 'background.paper', 
                 py: 1.5, 
                 textAlign: 'center', 
                 borderTop: '1px solid var(--border)', 
                 boxShadow: '0 -10px 10px -10px rgba(0,0,0,0.1)' // Sombrilla sutil hacia arriba
             }}>
                 <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600 }}>
                     ↓ Desliza para ver más
                 </Typography>
             </Box>
          )}
          
        </Menu>
      </Box>
    </Box>
  );
};
export default TopBar;
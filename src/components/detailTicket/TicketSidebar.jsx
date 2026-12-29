import { Stack} from "@mui/material";
import AssignAdminPanel from "./AssignAdminPanel";
import PriorityAndLabelsPanel from "./PriorityAndLabelsPanel";
import StatusActionsPanel from "./StatusActionsPanel";
import { TICKET_STATUS } from "../../utils/enums";

const TicketSidebar = ({ ticket, isAdmin, currentUser, onRefresh }) => {

  const hasId = currentUser?.id != null;
  const isAssignedToMe = hasId && ticket?.assignedToId != null && ticket.assignedToId === currentUser.id;
  const isCreatorEmployee = hasId && ticket?.createdById != null && ticket.createdById === currentUser.id && !isAdmin;
  const isClosed = ticket?.status === TICKET_STATUS.CLOSED;

  return (
        <Stack spacing={2}>
            {isAdmin && hasId && (
                <AssignAdminPanel ticket={ticket} onRefresh={onRefresh} />
            )}
            {isAdmin && (
                <PriorityAndLabelsPanel
                    ticket={ticket}
                    isAssignedToMe={isAssignedToMe}
                    isClosed={isClosed}
                    onRefresh={onRefresh}
                />
            )}
            <StatusActionsPanel
                ticket={ticket}
                isAdmin={isAdmin}
                isAssignedToMe={isAssignedToMe}
                isCreatorEmployee={isCreatorEmployee}
                onRefresh={onRefresh}
            />
        </Stack>
    );
};

export default TicketSidebar;

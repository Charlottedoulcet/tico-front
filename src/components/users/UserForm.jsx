import { Box, TextField, MenuItem, Typography } from "@mui/material";
import { ROLE_CONFIG } from "../../utils/enums";

const UserForm = ({ formData, onChange, subtitle, showStatus = false, showPending = false, errors = {} }) => (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {subtitle && (
            <Typography variant="body2" color="text.secondary">
                {subtitle}
            </Typography>
        )}
        <TextField
            label="Nombre"
            name="name"
            error={Boolean(errors.name)}
            helperText={errors.name}
            value={formData.name}
            onChange={onChange}
            fullWidth
            size="small"
            placeholder="Ana García"
            InputLabelProps={{ shrink: true }}
        />
        <TextField
            label="Email"
            name="email"
            error={Boolean(errors.email)}
            helperText={errors.email}
            value={formData.email}
            onChange={onChange}
            fullWidth
            size="small"
            placeholder="ana@cohispania.com"
            InputLabelProps={{ shrink: true }}
        />
        <TextField
            label="Rol"
            name="role"
            error={Boolean(errors.roles)}
            helperText={errors.roles}
            value={formData.roles?.[0] ?? "EMPLOYEE"}
            onChange={(e) => onChange({ target: { name: "roles", value: [e.target.value] } })}
            fullWidth
            size="small"
            select
            InputLabelProps={{ shrink: true }}
        >
            <MenuItem value="EMPLOYEE">{ROLE_CONFIG.EMPLOYEE.label}</MenuItem>
            <MenuItem value="ADMIN">{ROLE_CONFIG.ADMIN.label}</MenuItem>
        </TextField>
        {showStatus && (
            <TextField
                label="Estado"
                name="status"
                value={formData.status}
                onChange={(e) => onChange({ target: { name: "status", value: e.target.value } })}
                fullWidth
                size="small"
                select
                InputLabelProps={{ shrink: true }}
            >
                <MenuItem value="ACTIVE">Activo</MenuItem>
                <MenuItem value="DEACTIVATED">Inactivo</MenuItem>
                {showPending && <MenuItem value="PENDING">Pendiente de activación</MenuItem>}
            </TextField>
        )}
    </Box>
);

export default UserForm;
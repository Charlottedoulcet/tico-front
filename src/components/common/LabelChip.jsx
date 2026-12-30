import React from "react";
import { Chip, ButtonBase } from "@mui/material";
import { getContrastText } from "../../utils/getContrastText";
import CancelIcon from "@mui/icons-material/Cancel";
import DoNotDisturbIcon from "@mui/icons-material/DoNotDisturb";

export const LabelChip = ({ label, sxOverrides, onDelete }) => {
    if (!label) return null;

    return (
        <Chip
            label={label.name ?? label}
            icon={label.isActive === false ? <DoNotDisturbIcon style={{ fontSize: 14, color: getContrastText(label.color) }} /> : undefined}
            onDelete={onDelete}
            deleteIcon={onDelete ? <ButtonBase type="button" aria-label={`Quitar etiqueta ${label.name ?? label}`}><CancelIcon fontSize="inherit" /></ButtonBase> : undefined}
            size="small"
            sx={{
                bgcolor: label.color ? `${label.color}80` : "grey.300",
                color: getContrastText(label.color),
                fontWeight: 600,
                ...sxOverrides
            }}
        />
    );
};

export default LabelChip;
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";
import ForgotPasswordModal from "../components/login/ForgotPasswordModal.jsx";

vi.mock("../services/authService.js", () => ({
  requestPasswordReset: vi.fn(),
}));

import { requestPasswordReset } from "../services/authService.js";

const mockOnClose = vi.fn();
const mockOnSuccess = vi.fn();

const renderModal = (props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <ForgotPasswordModal open={true} onClose={mockOnClose} onSuccess={mockOnSuccess} {...props} />
    </ThemeProvider>,
  );

describe("ForgotPasswordModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza el modal correctamente cuando está abierto", () => {
    renderModal();
    expect(screen.getByText("Recupera tu contraseña")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("tu.nombre@cohispania.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /enviar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeInTheDocument();
  });

  it("no muestra el modal cuando open es false", () => {
    renderModal({ open: false });
    expect(screen.queryByText("Recupera tu contraseña")).not.toBeInTheDocument();
  });

  it("muestra error si se envía sin email", async () => {
    renderModal();
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    expect(screen.getByText("Introduce tu correo electrónico.")).toBeInTheDocument();
  });

  it("muestra error de formato y no llama a la API si el email no es válido", async () => {
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "abc");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("El correo electrónico no es válido.");
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });

  it("llama a requestPasswordReset con el email introducido", async () => {
    requestPasswordReset.mockResolvedValueOnce({});
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "ana@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(requestPasswordReset).toHaveBeenCalledWith("ana@cohispania.com");
    });
  });

  it("llama a onSuccess con el mensaje correcto tras un envío exitoso", async () => {
    requestPasswordReset.mockResolvedValueOnce({});
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "ana@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith("Si el email está registrado, recibirás las instrucciones en breve.");
    });
  });

  it("llama a onSuccess en un error 404 para no revelar si el email existe", async () => {
    requestPasswordReset.mockRejectedValueOnce({ response: { status: 404 } });
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "noexiste@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledWith("Si el email está registrado, recibirás las instrucciones en breve.");
    });
  });

  it("llama a onClose en un error 404", async () => {
    requestPasswordReset.mockRejectedValueOnce({ response: { status: 404 } });
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "noexiste@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it("muestra el friendlyMessage del error de servidor", async () => {
    requestPasswordReset.mockRejectedValueOnce({ friendlyMessage: "Servicio no disponible." });
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "ana@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(screen.getByText("Servicio no disponible.")).toBeInTheDocument();
    });
  });

  it("muestra error genérico si no hay friendlyMessage", async () => {
    requestPasswordReset.mockRejectedValueOnce({});
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "ana@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => {
      expect(screen.getByText("Error al conectar con el servidor. Inténtalo de nuevo.")).toBeInTheDocument();
    });
  });

  it("llama a onClose al hacer click en Cancelar", async () => {
    renderModal();
    await userEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(mockOnClose).toHaveBeenCalled();
  });

  it("limpia el email y el error al cerrar", async () => {
    requestPasswordReset.mockRejectedValueOnce({});
    renderModal();
    const input = screen.getByPlaceholderText("tu.nombre@cohispania.com");
    await userEvent.type(input, "ana@cohispania.com");
    await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
    await waitFor(() => screen.getByText("Error al conectar con el servidor. Inténtalo de nuevo."));

    await userEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(input).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  describe("estado de carga al reabrir", () => {
    const EMAIL = "ana@cohispania.com";
    const placeholder = "tu.nombre@cohispania.com";

    const setOpen = (rerender, open) =>
      rerender(
        <ThemeProvider theme={theme}>
          <ForgotPasswordModal open={open} onClose={mockOnClose} onSuccess={mockOnSuccess} />
        </ThemeProvider>,
      );

    const sendAndReopen = async () => {
      const { rerender } = renderModal();
      await userEvent.type(screen.getByPlaceholderText(placeholder), EMAIL);
      await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
      await waitFor(() => expect(mockOnClose).toHaveBeenCalled());
      setOpen(rerender, false);
      await waitFor(() => expect(screen.queryByText("Recupera tu contraseña")).not.toBeInTheDocument());
      setOpen(rerender, true);
      return rerender;
    };

    it("tras un envío exitoso, al reabrir muestra Enviar habilitado, sin spinner, con campo vacío y sin error", async () => {
      requestPasswordReset.mockResolvedValueOnce({});
      await sendAndReopen();
      expect(await screen.findByRole("button", { name: /enviar/i })).toBeEnabled();
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
      expect(screen.getByPlaceholderText(placeholder)).toHaveValue("");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("tras un 404, al reabrir muestra Enviar habilitado", async () => {
      requestPasswordReset.mockRejectedValueOnce({ response: { status: 404 } });
      await sendAndReopen();
      expect(await screen.findByRole("button", { name: /enviar/i })).toBeEnabled();
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("tras reabrir, permite pedir un segundo código con el botón", async () => {
      requestPasswordReset.mockResolvedValue({});
      await sendAndReopen();
      await userEvent.type(await screen.findByPlaceholderText(placeholder), "otra@cohispania.com");
      await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
      await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledTimes(2));
      expect(requestPasswordReset).toHaveBeenLastCalledWith("otra@cohispania.com");
      expect(mockOnSuccess).toHaveBeenCalledTimes(2);
    });

    it("tras reabrir, Enter en el campo email envía la petición otra vez", async () => {
      requestPasswordReset.mockResolvedValue({});
      await sendAndReopen();
      await userEvent.type(await screen.findByPlaceholderText(placeholder), "otra@cohispania.com{Enter}");
      await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledTimes(2));
      expect(requestPasswordReset).toHaveBeenLastCalledWith("otra@cohispania.com");
    });

    it("mientras la petición está pendiente, Enviar está deshabilitado con spinner y un segundo click no envía otra", async () => {
      let resolveRequest;
      requestPasswordReset.mockReturnValueOnce(new Promise((resolve) => { resolveRequest = resolve; }));
      renderModal();
      await userEvent.type(screen.getByPlaceholderText(placeholder), EMAIL);
      await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
      const button = screen.getByRole("progressbar").closest("button");
      expect(button).toBeDisabled();
      await userEvent.setup({ pointerEventsCheck: 0 }).click(button);
      expect(requestPasswordReset).toHaveBeenCalledTimes(1);
      resolveRequest({});
      await waitFor(() => expect(mockOnSuccess).toHaveBeenCalled());
    });

    it("tras un error que no es 404, Enviar vuelve a estar habilitado y se muestra el error", async () => {
      requestPasswordReset.mockRejectedValueOnce({ friendlyMessage: "Servicio no disponible." });
      renderModal();
      await userEvent.type(screen.getByPlaceholderText(placeholder), EMAIL);
      await userEvent.click(screen.getByRole("button", { name: /enviar/i }));
      expect(await screen.findByText("Servicio no disponible.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /enviar/i })).toBeEnabled();
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    });
  });

  it("envía el formulario al presionar Enter en el campo email", async () => {
    requestPasswordReset.mockResolvedValueOnce({});
    renderModal();
    await userEvent.type(screen.getByPlaceholderText("tu.nombre@cohispania.com"), "ana@cohispania.com{Enter}");
    await waitFor(() => {
      expect(requestPasswordReset).toHaveBeenCalledWith("ana@cohispania.com");
    });
  });

  it("el diálogo ocupa el ancho disponible con un máximo de 400px y deja margen lateral", () => {
    renderModal();
    const paper = screen.getByRole("dialog").closest(".MuiDialog-paper");
    // The paper's own emotion class is the one that sets the sx overrides.
    const own = [...paper.classList].find((c) => /^css-.*-MuiDialog-paper$/.test(c));
    const decl = (prop) => {
      let value;
      for (const sheet of document.styleSheets) {
        for (const rule of sheet.cssRules) {
          if (rule.selectorText === `.${own}` && rule.style.getPropertyValue(prop)) {
            value = rule.style.getPropertyValue(prop);
          }
        }
      }
      return value;
    };
    expect(decl("width")).toBe("100%");
    expect(decl("max-width")).toBe("400px");
    expect(parseFloat(decl("margin"))).toBeGreaterThan(0);
  });
});

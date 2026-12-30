import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AuthCodeForm from "../components/auth/AuthCodeForm.jsx";
import { ThemeProvider } from "@mui/material/styles";
import theme from "../styles/theme.js";


const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
    const actual = await vi.importActual("react-router-dom");
    return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("../components/auth/CodeInputs.jsx", () => ({
    default: ({ value, onChange }) => (
        <input
            data-testid="code-input"
            value={value.join("")}
            onChange={(e) => {
                const chars = e.target.value.padEnd(6, "").split("").slice(0, 6);
                onChange(chars);
            }}
            maxLength={6}
        />
    ),
}));

const mockSubmitFn = vi.fn();
const mockResendFn  = vi.fn();

const renderForm = (email = "test@cohispania.com") =>
    render(
        <ThemeProvider theme={theme}>
            <MemoryRouter initialEntries={[`/activation?email=${email}`]}>
                <AuthCodeForm
                    title="Activa tu cuenta"
                    buttonLabel="Activar cuenta"
                    submitFn={mockSubmitFn}
                    resendFn={mockResendFn}
                    successPath="/login?activated=1"
                />
            </MemoryRouter>
        </ThemeProvider>
    );

// The module is mocked above; render the real one for the focus tests.
const renderRealCodeInputs = async () => {
    const { default: RealCodeInputs } = await vi.importActual("../components/auth/CodeInputs.jsx");
    const Harness = () => {
        const [value, setValue] = React.useState(["", "", "", "", "", ""]);
        return <RealCodeInputs value={value} onChange={setValue} />;
    };
    render(
        <ThemeProvider theme={theme}>
            <Harness />
        </ThemeProvider>
    );
    return Array.from({ length: 6 }, (_, i) => screen.getByRole("textbox", { name: `Dígito ${i + 1} de 6` }));
};

describe("AuthCodeForm", () => {

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("renderiza el título y el email", () => {
        renderForm();
        expect(screen.getByText("Activa tu cuenta")).toBeInTheDocument();
        expect(screen.getByText("test@cohispania.com")).toBeInTheDocument();
    });

    it("muestra error si el código está incompleto", async () => {
        renderForm();
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        expect(screen.getByText("Introduce los 6 caracteres del código.")).toBeInTheDocument();
    });

    it("muestra error si la contraseña es menor de 8 caracteres", async () => {
        renderForm();
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "corta");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        expect(screen.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeInTheDocument();
    });

    it("muestra error si las contraseñas no coinciden", async () => {
        renderForm();
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "contraseña1");
        await userEvent.type(screen.getByPlaceholderText("Repite la contraseña"), "contraseña2");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        expect(screen.getByText("Las contraseñas no coinciden.")).toBeInTheDocument();
    });

    it("llama a submitFn con los datos correctos", async () => {
        mockSubmitFn.mockResolvedValueOnce({});
        renderForm();
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "contraseña123");
        await userEvent.type(screen.getByPlaceholderText("Repite la contraseña"), "contraseña123");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        await waitFor(() => {
            expect(mockSubmitFn).toHaveBeenCalledWith({
                email: "test@cohispania.com",
                code: "ABC123",
                password: "contraseña123",
                confirmPassword: "contraseña123",
            });
        });
    });

    it("navega a successPath tras activar correctamente", async () => {
        mockSubmitFn.mockResolvedValueOnce({});
        renderForm();
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "contraseña123");
        await userEvent.type(screen.getByPlaceholderText("Repite la contraseña"), "contraseña123");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith("/login?activated=1");
        });
    });

    it("muestra error si submitFn falla", async () => {
        mockSubmitFn.mockRejectedValueOnce({
            response: { data: { mensaje: "Código inválido." } }
        });
        renderForm();
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "contraseña123");
        await userEvent.type(screen.getByPlaceholderText("Repite la contraseña"), "contraseña123");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
        await waitFor(() => {
            expect(screen.getByText("Código inválido.")).toBeInTheDocument();
        });
    });

    it("llama a resendFn al hacer clic en reenviar", async () => {
        mockResendFn.mockResolvedValueOnce({});
        renderForm();
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        await waitFor(() => {
            expect(mockResendFn).toHaveBeenCalledWith("test@cohispania.com");
        });
    });

    it("muestra mensaje de éxito tras reenviar", async () => {
        mockResendFn.mockResolvedValueOnce({});
        renderForm();
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        await waitFor(() => {
            expect(screen.getByText("Te hemos enviado un nuevo código.")).toBeInTheDocument();
        });
    });

    const fillAndSubmit = async () => {
        await userEvent.type(screen.getByTestId("code-input"), "ABC123");
        await userEvent.type(screen.getByPlaceholderText("Mínimo 8 caracteres"), "contraseña123");
        await userEvent.type(screen.getByPlaceholderText("Repite la contraseña"), "contraseña123");
        await userEvent.click(screen.getByRole("button", { name: /activar cuenta/i }));
    };

    const GENERIC = "Ha ocurrido un error. Inténtalo de nuevo.";

    it.each([
        ["no hay response", new Error("Network Error")],
        ["data sin mensaje", { response: { data: {} } }],
        ["mensaje vacío", { response: { data: { mensaje: "" } } }],
    ])("muestra el error genérico si submitFn falla y %s", async (_, err) => {
        mockSubmitFn.mockRejectedValueOnce(err);
        renderForm();
        await fillAndSubmit();
        expect(await screen.findByRole("alert")).toHaveTextContent(GENERIC);
    });

    it("muestra el mensaje del servidor en el alert y vacía el código si contiene expirado", async () => {
        mockSubmitFn.mockRejectedValueOnce({
            response: { data: { mensaje: "El código ha expirado." } },
        });
        renderForm();
        await fillAndSubmit();
        expect(await screen.findByRole("alert")).toHaveTextContent("El código ha expirado.");
        expect(screen.getByTestId("code-input")).toHaveValue("");
    });

    it("muestra el mensaje del servidor si falla el reenvío", async () => {
        mockResendFn.mockRejectedValueOnce({
            response: { data: { mensaje: "Demasiados intentos." } },
        });
        renderForm();
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        expect(await screen.findByRole("alert")).toHaveTextContent("Demasiados intentos.");
        expect(screen.queryByText("Te hemos enviado un nuevo código.")).not.toBeInTheDocument();
    });

    it("muestra el error genérico si falla el reenvío sin mensaje del servidor", async () => {
        mockResendFn.mockRejectedValueOnce(new Error("Network Error"));
        renderForm();
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        expect(await screen.findByRole("alert")).toHaveTextContent(GENERIC);
        expect(screen.queryByText(/No se ha podido reenviar el código/)).not.toBeInTheDocument();
    });

    it("CodeInputs: cada input muestra foco visible al tabular y lo pierde al salir", async () => {
        const user = userEvent.setup();
        const inputs = await renderRealCodeInputs();
        for (const input of inputs) {
            await user.tab();
            expect(input).toHaveFocus();
            // jsdom cannot evaluate :focus-visible, so read the rule that applies to the input.
            const rule = [...document.styleSheets]
                .flatMap((sheet) => [...sheet.cssRules])
                .find((r) => r.selectorText?.includes(":focus-visible") && input.matches(r.selectorText.replace(/:focus-visible/g, "")));
            expect(rule).toBeTruthy();
            expect(rule.style.outline).toMatch(/^2px solid/);
        }
        await user.tab();
        for (const input of inputs) {
            expect(input).not.toHaveFocus();
            expect(getComputedStyle(input).outlineStyle).not.toBe("solid");
            expect(input.style.outline).toBe("");
        }
    });

    it("CodeInputs: escribir avanza, Backspace en vacío retrocede y pegar rellena los seis", async () => {
        const user = userEvent.setup();
        const inputs = await renderRealCodeInputs();
        await user.click(inputs[0]);
        await user.keyboard("a");
        expect(inputs[0]).toHaveValue("A");
        expect(inputs[1]).toHaveFocus();
        await user.keyboard("{Backspace}");
        expect(inputs[0]).toHaveFocus();

        await user.click(inputs[0]);
        await user.paste("xyz789");
        expect(inputs.map((i) => i.value).join("")).toBe("XYZ789");
    });

    it("un reenvío fallido no inicia el enfriamiento", async () => {
        mockResendFn.mockRejectedValueOnce({
            response: { data: { mensaje: "Demasiados intentos." } },
        });
        mockResendFn.mockResolvedValueOnce({});
        renderForm();
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        await screen.findByRole("alert");
        await userEvent.click(screen.getByText(/no he recibido el código/i));
        await waitFor(() => expect(mockResendFn).toHaveBeenCalledTimes(2));
        expect(await screen.findByText("Te hemos enviado un nuevo código.")).toBeInTheDocument();
    });

    it("la tarjeta ocupa el ancho disponible con un máximo de 420px", () => {
        const { container } = renderForm();
        const form = container.querySelector("form");
        const style = getComputedStyle(form);
        expect(style.width).toBe("100%");
        expect(style.maxWidth).toBe("420px");
    });
});

describe("AuthCodeForm: sin email", () => {
    const renderAtUrl = (url) =>
        render(
            <ThemeProvider theme={theme}>
                <MemoryRouter initialEntries={[url]}>
                    <Routes>
                        <Route
                            path="/activation"
                            element={
                                <AuthCodeForm
                                    title="Activa tu cuenta"
                                    buttonLabel="Activar cuenta"
                                    submitFn={mockSubmitFn}
                                    resendFn={mockResendFn}
                                    successPath="/login?activated=1"
                                />
                            }
                        />
                        <Route path="/login" element={<h1>Login</h1>} />
                    </Routes>
                </MemoryRouter>
            </ThemeProvider>
        );

    it("sin ?email= no muestra el formulario, avisa y ofrece volver al login", async () => {
        renderAtUrl("/activation");
        expect(screen.queryByTestId("code-input")).not.toBeInTheDocument();
        expect(screen.queryByPlaceholderText("Mínimo 8 caracteres")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /activar cuenta/i })).not.toBeInTheDocument();
        expect(screen.getByRole("alert")).toBeInTheDocument();
        const link = screen.getByRole("link", { name: "Volver al inicio de sesión" });
        expect(link).toHaveAttribute("href", "/login");
        await userEvent.click(link);
        expect(screen.getByRole("heading", { name: "Login" })).toBeInTheDocument();
    });

    it("con ?email= vacío tampoco muestra el formulario", () => {
        renderAtUrl("/activation?email=");
        expect(screen.queryByTestId("code-input")).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Volver al inicio de sesión" })).toBeInTheDocument();
    });

    it("con ?email= muestra el formulario y el email, sin aviso", () => {
        renderAtUrl("/activation?email=a@b.com");
        expect(screen.getByTestId("code-input")).toBeInTheDocument();
        expect(screen.getByText("a@b.com")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Volver al inicio de sesión" })).not.toBeInTheDocument();
    });
});

(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");

    const el = {
        info: document.getElementById("atendimento-paciente-info"),
        aviso: document.getElementById("aviso-pagina"),
        nome: document.getElementById("atendimento-paciente-nome"),
        cpf: document.getElementById("atendimento-paciente-cpf"),
        data: document.getElementById("atendimento-data"),
        motivo: document.getElementById("atendimento-motivo"),
        badge: document.getElementById("laudo-status-badge"),
        texto: document.getElementById("texto-laudo"),
        contador: document.getElementById("laudo-contador"),
        btnFinalizar: document.getElementById("btn-finalizar"),
        btnRascunho: document.getElementById("btn-rascunho")
    };

    let consultaId = null;
    let bloqueado = false;
    let enviando = false;

    if (!token) {
        window.location.href = "../index.html";
        return;
    }

    // ---------- Utilidades ----------

    function obterConsultaId() {
        const daUrl = new URLSearchParams(window.location.search).get("id");
        if (daUrl) return daUrl;
        try {
            const salva = JSON.parse(sessionStorage.getItem("atendimentoSelecionado") || "null");
            return salva?.id ?? null;
        } catch (_) {
            return null;
        }
    }

    function formatarCpf(valor) {
        const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
        return d
            .replace(/^(\d{3})(\d)/, "$1.$2")
            .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
            .replace(/\.(\d{3})(\d)/, ".$1-$2");
    }

    function formatarDataHora(valor) {
        const data = new Date(valor);
        if (!valor || Number.isNaN(data.getTime())) return "Data não informada";
        return new Intl.DateTimeFormat("pt-BR", {
            day: "2-digit", month: "2-digit", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        }).format(data);
    }

    async function lerMensagemDeErro(resposta) {
        if (resposta.status === 401 || resposta.status === 403) {
            return "Sessão expirada. Faça login novamente.";
        }
        const texto = await resposta.text().catch(() => "");
        try {
            const json = JSON.parse(texto);
            return json.response || json.message || `Erro (HTTP ${resposta.status}).`;
        } catch (_) {
            return texto || `Erro (HTTP ${resposta.status}).`;
        }
    }

    // ---------- Avisos e badge ----------

    function mostrarAviso(mensagem, tipo = "info") {
        const cores = {
            erro: { cor: "#B91C1C", fundo: "#FEE2E2" },
            sucesso: { cor: "#166534", fundo: "#DCFCE7" },
            info: { cor: "#1E3A5F", fundo: "#E0F2FE" }
        };
        const { cor, fundo } = cores[tipo] || cores.info;
        el.aviso.textContent = mensagem;
        el.aviso.style.display = "block";
        el.aviso.style.color = cor;
        el.aviso.style.background = fundo;
    }

    function mostrarBadge(texto, cor, fundo) {
        el.badge.textContent = texto;
        el.badge.style.display = "inline-block";
        el.badge.style.color = cor;
        el.badge.style.background = fundo;
    }

    function badgeRascunho() {
        mostrarBadge("Rascunho", "#B45309", "#FEF3C7");
    }

    function badgeFinalizado() {
        mostrarBadge("Finalizado", "#166534", "#DCFCE7");
    }

    // ---------- Estado da tela ----------

    function atualizarEstado() {
        el.contador.textContent = String(el.texto.value.length);
        const temTexto = el.texto.value.trim().length > 0;
        const liberado = !bloqueado && !enviando && temTexto;
        el.btnFinalizar.disabled = !liberado;
        el.btnRascunho.disabled = !liberado;
    }

    function bloquear() {
        bloqueado = true;
        el.texto.readOnly = true;
        atualizarEstado();
    }

    function preencher(a) {
        el.info.textContent = `Atendimento de ${a.pacienteNome}`;
        el.nome.textContent = a.pacienteNome || "—";
        el.cpf.textContent = a.pacienteCpf ? formatarCpf(a.pacienteCpf) : "Não informado";
        el.data.textContent = formatarDataHora(a.dataHora);
        el.motivo.textContent = (a.motivo || "").trim() || "Não informado";
        el.texto.value = a.laudoTexto || "";

        if (a.laudoFinalizado) {
            badgeFinalizado();
            mostrarAviso("Este atendimento já foi finalizado. O laudo está disponível para o paciente.", "info");
            bloquear();
        } else if (a.status === "CANCELADA") {
            mostrarAviso("Esta consulta foi cancelada.", "erro");
            bloquear();
        } else if (el.texto.value.trim()) {
            badgeRascunho();
        }

        atualizarEstado();
    }

    // ---------- Carregar ----------

    async function carregar() {
        consultaId = obterConsultaId();
        if (!consultaId) {
            el.info.textContent = "Consulta não informada.";
            mostrarAviso("Volte para a agenda e clique em \"Iniciar atendimento\".", "erro");
            return;
        }

        try {
            const resposta = await fetch(
                `${API_URL}/med/painel/consultas/${encodeURIComponent(consultaId)}`,
                { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
            );

            if (!resposta.ok) {
                el.info.textContent = "Não foi possível carregar o atendimento.";
                mostrarAviso(await lerMensagemDeErro(resposta), "erro");
                return;
            }

            preencher(await resposta.json());
        } catch (erro) {
            console.error("Erro ao carregar o atendimento:", erro);
            el.info.textContent = "Não foi possível carregar o atendimento.";
            mostrarAviso("Erro ao conectar com o servidor. Tente novamente.", "erro");
        }
    }

    // ---------- Salvar rascunho / finalizar ----------

    async function salvar(finalizar) {
        if (bloqueado || enviando) return;

        const texto = el.texto.value.trim();
        if (!texto) {
            mostrarAviso("Escreva o laudo antes de continuar.", "erro");
            return;
        }

        if (finalizar && !window.confirm(
            "Finalizar o atendimento?\n\nDepois de finalizado, o laudo não poderá ser editado e ficará visível para o paciente."
        )) {
            return;
        }

        enviando = true;
        const botao = finalizar ? el.btnFinalizar : el.btnRascunho;
        const textoOriginal = botao.textContent;
        botao.textContent = finalizar ? "Finalizando..." : "Salvando...";
        atualizarEstado();

        try {
            const resposta = await fetch(
                `${API_URL}/med/painel/consultas/${encodeURIComponent(consultaId)}/laudo`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ texto, finalizar })
                }
            );

            if (!resposta.ok) throw new Error(await lerMensagemDeErro(resposta));

            if (finalizar) {
                badgeFinalizado();
                mostrarAviso("Atendimento finalizado! O paciente já pode ver o laudo.", "sucesso");
                bloqueado = true;
                el.texto.readOnly = true;
                sessionStorage.removeItem("atendimentoSelecionado");
                setTimeout(() => { window.location.href = "medico.html"; }, 1500);
            } else {
                badgeRascunho();
                mostrarAviso("Rascunho salvo. Só você consegue ver.", "sucesso");
            }
        } catch (erro) {
            console.error("Erro ao salvar o laudo:", erro);
            mostrarAviso(erro.message || "Não foi possível salvar. Tente novamente.", "erro");
        } finally {
            enviando = false;
            botao.textContent = textoOriginal;
            atualizarEstado();
        }
    }

    el.texto.addEventListener("input", atualizarEstado);
    el.btnFinalizar.addEventListener("click", () => salvar(true));
    el.btnRascunho.addEventListener("click", () => salvar(false));

    carregar();
})();
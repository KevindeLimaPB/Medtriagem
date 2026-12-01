(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");

    const containerLista = document.getElementById("lista-consultas-medico");
    const estadoVazio = document.getElementById("consultas-vazio");
    const vazioTitulo = document.getElementById("consultas-vazio-titulo");
    const vazioTexto = document.getElementById("consultas-vazio-texto");
    const btnLimparFiltro = document.getElementById("btn-limpar-filtro");
    const botoesFiltro = document.querySelectorAll(".filtro-btn");
    const contadores = document.querySelectorAll(".filtro-count");

    let todasConsultas = [];
    let filtroAtual = "todas";

    if (!token) {
        window.location.href = "../index.html";
        return;
    }

    function formatarCpf(valor) {
        const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
        return d
            .replace(/^(\d{3})(\d)/, "$1.$2")
            .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
            .replace(/\.(\d{3})(\d)/, ".$1-$2");
    }

    function obterDataHora(valor) {
        const data = new Date(valor);
        if (!valor || Number.isNaN(data.getTime())) {
            return { data: "Data não informada", horario: "Horário não informado" };
        }
        return {
            data: new Intl.DateTimeFormat("pt-BR", {
                weekday: "long", day: "2-digit", month: "long", year: "numeric"
            }).format(data),
            horario: new Intl.DateTimeFormat("pt-BR", {
                hour: "2-digit", minute: "2-digit"
            }).format(data)
        };
    }

    async function carregarConsultas() {
        try {
            const resposta = await fetch(`${API_URL}/med/painel/consultas`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                console.error("Erro ao carregar consultas");
                return;
            }

            todasConsultas = await resposta.json();
            atualizarContadores();
            filtrarEExibir();
        } catch (erro) {
            console.error("Erro de conexão:", erro);
        }
    }

    function atualizarContadores() {
        const total = todasConsultas.length;
        const aguardando = todasConsultas.filter(c => c.status === "EM_AGUARDO").length;
        const realizadas = todasConsultas.filter(c => c.status === "FINALIZADA").length;
        const canceladas = todasConsultas.filter(c => c.status === "CANCELADA").length;

        contadores.forEach(span => {
            const tipo = span.getAttribute("data-count");
            if (tipo === "todas") span.textContent = total;
            if (tipo === "Aguardando") span.textContent = aguardando;
            if (tipo === "Realizada") span.textContent = realizadas;
            if (tipo === "Cancelada") span.textContent = canceladas;
        });
    }

    function filtrarEExibir() {
        let filtradas = todasConsultas;

        if (filtroAtual === "Aguardando") {
            filtradas = todasConsultas.filter(c => c.status === "EM_AGUARDO");
        } else if (filtroAtual === "Realizada") {
            filtradas = todasConsultas.filter(c => c.status === "FINALIZADA");
        } else if (filtroAtual === "Cancelada") {
            filtradas = todasConsultas.filter(c => c.status === "CANCELADA");
        }

        renderizarLista(filtradas);
    }

    function renderizarLista(consultas) {
        containerLista.replaceChildren();

        if (consultas.length === 0) {
            estadoVazio.style.display = "block";
            btnLimparFiltro.style.display = filtroAtual !== "todas" ? "inline-block" : "none";
            return;
        }

        estadoVazio.style.display = "none";

        consultas.forEach(c => {
            const dh = obterDataHora(c.dataHora);
            const card = document.createElement("div");
            card.className = "card-consulta-item"; // Podes estilizar este card no CSS se necessário
            card.style.cssText = "background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);";

            const statusFormatado = {
                EM_AGUARDO: "Aguardando",
                FINALIZADA: "Realizada",
                CANCELADA: "Cancelada"
            }[c.status] || c.status;

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main);">${c.pacienteNome || "Paciente"}</h3>
                        <small style="color: var(--text-muted);">CPF: ${formatarCpf(c.pacienteCpf)}</small>
                    </div>
                    <span class="badge-${c.status}" style="padding: 4px 10px; border-radius: 12px; font-size: 0.85rem; font-weight: 500; background: #e0f2fe; color: #0369a1;">
                        ${statusFormatado}
                    </span>
                </div>
                <div style="font-size: 0.95rem; color: var(--text-main); margin-bottom: 8px;">
                    <strong>Data:</strong> ${dh.data}, às ${dh.horario}
                </div>
                <div style="font-size: 0.95rem; color: var(--text-muted);">
                    <strong>Motivo:</strong> ${c.motivo || "Não informado"}
                </div>
            `;
            containerLista.appendChild(card);
        });
    }

    botoesFiltro.forEach(btn => {
        btn.addEventListener("click", (e) => {
            botoesFiltro.forEach(b => {
                b.classList.remove("active");
                b.setAttribute("aria-pressed", "false");
            });
            const atual = e.currentTarget;
            atual.classList.add("active");
            atual.setAttribute("aria-pressed", "true");

            filtroAtual = atual.getAttribute("data-filtro");
            filtrarEExibir();
        });
    });

    btnLimparFiltro.addEventListener("click", () => {
        const btnTodas = document.querySelector('[data-filtro="todas"]');
        botoesFiltro.forEach(b => {
            b.classList.remove("active");
            b.setAttribute("aria-pressed", "false");
        });
        btnTodas.classList.add("active");
        btnTodas.setAttribute("aria-pressed", "true");

        filtroAtual = "todas";
        filtrarEExibir();
    });

    carregarConsultas();
})();
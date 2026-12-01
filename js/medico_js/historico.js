(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");

    const el = {
        total: document.getElementById("hist-total"),
        pacientes: document.getElementById("hist-pacientes"),
        mes: document.getElementById("hist-mes"),
        campoBusca: document.getElementById("busca-historico"),
        btnBuscar: document.getElementById("btn-buscar-historico"),
        btnLimparBusca: document.getElementById("btn-limpar-busca"),
        btnLimparFiltro: document.getElementById("btn-limpar-filtro-historico"),
        resultadoInfo: document.getElementById("resultado-info"),
        containerLista: document.getElementById("lista-historico-atendimentos"),
        estadoVazio: document.getElementById("historico-atend-vazio"),
        vazioTitulo: document.getElementById("historico-vazio-titulo"),
        vazioTexto: document.getElementById("historico-vazio-texto")
    };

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

    async function carregarResumo() {
        try {
            const resposta = await fetch(`${API_URL}/med/painel/historico/resumo`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });
            if (!resposta.ok) return;
            const dados = await resposta.json();

            el.total.textContent = dados.totalAtendimentos ?? 0;
            el.pacientes.textContent = dados.pacientesAtendidos ?? 0;
            el.mes.textContent = dados.atendimentosNoMes ?? 0;
        } catch (erro) {
            console.error("Erro ao carregar resumo do histórico:", erro);
        }
    }

    async function carregarHistorico(termo = "") {
        try {
            const url = `${API_URL}/med/painel/historico?termo=${encodeURIComponent(termo)}`;
            const resposta = await fetch(url, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                renderizarLista([]);
                return;
            }

            const dados = await resposta.json();
            renderizarLista(dados, termo);
        } catch (erro) {
            console.error("Erro ao buscar histórico:", erro);
            renderizarLista([]);
        }
    }

    function renderizarLista(atendimentos, termoBusca = "") {
        el.containerLista.replaceChildren();

        if (atendimentos.length === 0) {
            el.estadoVazio.style.display = "block";
            if (termoBusca) {
                el.vazioTitulo.textContent = "Nenhum resultado encontrado";
                el.vazioTexto.textContent = `Não encontramos atendimentos para "${termoBusca}".`;
                el.btnLimparFiltro.style.display = "inline-block";
            } else {
                el.vazioTitulo.textContent = "Nenhum atendimento encontrado";
                el.vazioTexto.textContent = "Seus atendimentos realizados aparecerão aqui.";
                el.btnLimparFiltro.style.display = "none";
            }
            el.resultadoInfo.textContent = "";
            return;
        }

        el.estadoVazio.style.display = "none";
        el.resultadoInfo.textContent = `Mostrando ${atendimentos.length} atendimento(s) realizado(s).`;

        atendimentos.forEach(a => {
            const dh = obterDataHora(a.dataHora);
            const card = document.createElement("div");
            card.style.cssText = "background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);";

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main);">${a.pacienteNome || "Paciente"}</h3>
                        <small style="color: var(--text-muted);">CPF: ${formatarCpf(a.pacienteCpf)}</small>
                    </div>
                    <span style="padding: 4px 10px; border-radius: 12px; font-size: 0.85rem; font-weight: 500; background: #dcfce7; color: #166534;">
                        Realizada
                    </span>
                </div>
                <div style="font-size: 0.95rem; color: var(--text-main); margin-bottom: 8px;">
                    <strong>Data:</strong> ${dh.data}, às ${dh.horario}
                </div>
                <div style="font-size: 0.95rem; color: var(--text-muted); margin-bottom: 8px;">
                    <strong>Motivo:</strong> ${a.motivo || "Não informado"}
                </div>
            `;
            el.containerLista.appendChild(card);
        });
    }

    function atualizarBotaoLimpar() {
        el.btnLimparBusca.style.display = el.campoBusca.value ? "inline-flex" : "none";
    }

    function executarBusca() {
        const termo = el.campoBusca.value.trim();
        carregarHistorico(termo);
    }

    function limparBusca() {
        el.campoBusca.value = "";
        atualizarBotaoLimpar();
        carregarHistorico("");
        el.campoBusca.focus();
    }

    el.campoBusca.addEventListener("input", atualizarBotaoLimpar);
    el.campoBusca.addEventListener("keydown", (e) => {
        if (e.key === "Enter") executarBusca();
    });
    el.btnBuscar.addEventListener("click", executarBusca);
    el.btnLimparBusca.addEventListener("click", limparBusca);
    el.btnLimparFiltro.addEventListener("click", limparBusca);

    // Inicialização
    carregarResumo();
    carregarHistorico();
})();
(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");
    const consultaIdUrl = new URLSearchParams(window.location.search).get("id");

    const diasGrid = document.getElementById("dias-grid");
    const horariosContainer = document.getElementById("horarios-container");
    const botaoConfirmar = document.getElementById("btn-confirmar-reagendamento");
    const aviso = document.getElementById("aviso-pagina");

    let consulta = null;
    let diaSelecionado = null;
    let horarioSelecionado = null;

    try {
        consulta = JSON.parse(sessionStorage.getItem("consultaSelecionada") || "null");
    } catch (erro) {
        console.error("Não foi possível ler a consulta:", erro);
    }

    if (consultaIdUrl) {
        const linkDetalhes = `detalhesConsulta.html?id=${encodeURIComponent(consultaIdUrl)}`;
        document.getElementById("back-detalhes")?.setAttribute("href", linkDetalhes);
        document.getElementById("btn-cancelar")?.setAttribute("href", linkDetalhes);
    }

    function humanizar(texto) {
        return String(texto || "")
            .replace(/_/g, " ")
            .toLocaleLowerCase("pt-BR")
            .replace(/(^|\s)\S/g, (letra) => letra.toLocaleUpperCase("pt-BR"));
    }

    function textoMedico(medico) {
        if (!medico) return "Médico não informado";
        if (typeof medico === "string") return medico;
        return medico.nome || medico.nomeCompleto || medico.name || (medico.crm ? `CRM ${medico.crm}` : "Médico não informado");
    }

    function obterDataConsulta() {
        return consulta?.dia_hora || consulta?.data_hora || consulta?.dataHora || consulta?.data;
    }

    function consultaCancelada() {
        return /cancelad/i.test(String(consulta?.status || "")) || Boolean(consulta?.canceladaEm);
    }

    function formatarDataCompleta(valor) {
        if (!valor) return "Não informada";
        const data = new Date(valor);
        if (Number.isNaN(data.getTime())) return String(valor);
        return new Intl.DateTimeFormat("pt-BR", {
            weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
            hour: "2-digit", minute: "2-digit"
        }).format(data);
    }

    function formatarDataCurta(data) {
        return new Intl.DateTimeFormat("pt-BR", {
            weekday: "long", day: "2-digit", month: "2-digit"
        }).format(data);
    }

    function formatarPreco(valor) {
        if (valor === "" || valor == null || !Number.isFinite(Number(valor))) return "Consulte o valor";
        return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    function precoConsulta() {
        const medico = consulta?.medico;
        return medico?.preco_consulta ?? medico?.precoConsulta ?? medico?.preco ?? medico?.valorConsulta ?? medico?.valor;
    }

    function preencherResumo() {
        const medico = consulta?.medico;
        const especialidade = medico?.especialidade || consulta?.especialidade || consulta?.especialidadeConsulta || "";

        document.getElementById("resumo-nome").textContent = `Dr(a). ${textoMedico(medico)}`;
        document.getElementById("resumo-especialidade").textContent = humanizar(especialidade);
        document.getElementById("resumo-atual").textContent = formatarDataCompleta(obterDataConsulta());
        document.getElementById("resumo-valor").textContent = formatarPreco(precoConsulta());
    }

    function chaveData(data) {
        return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
    }

    function renderizarDias() {
        diasGrid.replaceChildren();
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0);

        for (let i = 1; diasGrid.children.length < 7; i += 1) {
            const data = new Date(hoje);
            data.setDate(hoje.getDate() + i);

            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "dia-item";
            botao.setAttribute("aria-pressed", "false");
            botao.innerHTML = `<span class="dia-semana">${new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(data)}</span><span class="dia-data">${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(data)}</span>`;
            botao.addEventListener("click", () => selecionarDia(data, botao));
            diasGrid.appendChild(botao);
        }
    }

    function selecionarDia(data, botaoSelecionado) {
        diaSelecionado = data;
        horarioSelecionado = null;
        botaoConfirmar.disabled = true;

        document.querySelectorAll(".dia-item").forEach((botao) => {
            const selecionado = botao === botaoSelecionado;
            botao.classList.toggle("selected", selecionado);
            botao.setAttribute("aria-pressed", String(selecionado));
        });

        document.getElementById("resumo-nova-data").textContent = "Nenhuma";
        renderizarHorarios();
    }

    function renderizarHorarios() {
        horariosContainer.replaceChildren();

        const titulo = document.createElement("h3");
        titulo.className = "section-title";
        titulo.textContent = `Horários para ${formatarDataCurta(diaSelecionado)}`;

        const grade = document.createElement("div");
        grade.className = "horarios-grid";

        // Horários de exemplo; a disponibilidade real ainda não é consultada na API.
        const horarios = diaSelecionado.getDay() === 6
            ? ["09:00", "10:00", "11:00"]
            : ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"];

        horarios.forEach((horario) => {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "btn-horario";
            botao.textContent = horario;
            botao.setAttribute("aria-pressed", "false");
            botao.addEventListener("click", () => selecionarHorario(horario, botao));
            grade.appendChild(botao);
        });

        horariosContainer.append(titulo, grade);
    }

    function selecionarHorario(horario, botaoSelecionado) {
        horarioSelecionado = horario;

        document.querySelectorAll(".btn-horario").forEach((botao) => {
            const selecionado = botao === botaoSelecionado;
            botao.classList.toggle("selected", selecionado);
            botao.setAttribute("aria-pressed", String(selecionado));
        });

        document.getElementById("resumo-nova-data").textContent =
            `${formatarDataCurta(diaSelecionado)} às ${horario}`;
        botaoConfirmar.disabled = consultaCancelada();
        aviso.style.display = "none";
    }

    function mostrarAviso(mensagem, erro = false) {
        aviso.textContent = mensagem;
        aviso.style.display = "block";
        aviso.style.color = erro ? "#B91C1C" : "#166534";
        aviso.style.background = erro ? "#FEE2E2" : "#DCFCE7";
    }

    async function lerMensagemDeErro(resposta) {
        const texto = await resposta.text().catch(() => "");
        try {
            return JSON.parse(texto).response || `Falha ao reagendar (HTTP ${resposta.status}).`;
        } catch (_) {
            return texto || `Falha ao reagendar (HTTP ${resposta.status}).`;
        }
    }

    async function confirmarReagendamento() {
        if (!diaSelecionado || !horarioSelecionado) return;
        const id = consulta?.id || consultaIdUrl;
        if (!id) {
            mostrarAviso("Não foi possível identificar a consulta.", true);
            return;
        }

        botaoConfirmar.disabled = true;
        botaoConfirmar.textContent = "Reagendando...";

        try {
            const novaDataHora = `${chaveData(diaSelecionado)}T${horarioSelecionado}:00`;

            const resposta = await fetch(`${API_URL}/consulta/${encodeURIComponent(id)}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ data_hora: novaDataHora })
            });

            if (!resposta.ok) throw new Error(await lerMensagemDeErro(resposta));

            if (consulta) {
                consulta.dia_hora = novaDataHora;
                sessionStorage.setItem("consultaSelecionada", JSON.stringify(consulta));
            }

            mostrarAviso("Consulta reagendada com sucesso!");
            botaoConfirmar.textContent = "Reagendamento concluído";
            setTimeout(() => { window.location.href = "../paciente.html"; }, 1200);
        } catch (erro) {
            console.error("Erro ao reagendar:", erro);
            mostrarAviso(erro.message || "Não foi possível reagendar. Tente novamente.", true);
            botaoConfirmar.disabled = false;
            botaoConfirmar.textContent = "Confirmar reagendamento";
        }
    }

    if (consultaCancelada()) {
        mostrarAviso("Esta consulta está cancelada e não pode ser reagendada.", true);
        botaoConfirmar.disabled = true;
    }

    botaoConfirmar.addEventListener("click", confirmarReagendamento);
    preencherResumo();
    renderizarDias();
})();
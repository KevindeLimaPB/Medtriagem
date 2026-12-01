(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");

    // Busca
    const campoCpf = document.getElementById("busca-paciente-cpf");
    const btnBuscar = document.getElementById("btn-buscar-paciente");
    const btnLimparCpf = document.getElementById("btn-limpar-cpf");
    const btnFecharBusca = document.getElementById("btn-fechar-busca");
    const secaoResultado = document.getElementById("resultado-busca");
    const tabelaBody = document.getElementById("tabela-pacientes-body");

    // Cards de totais
    const totais = {
        pacientes: document.getElementById("total-pacientes"),
        consultas: document.getElementById("total-consultas"),
        atendimentos: document.getElementById("total-atendimentos")
    };

    // Card azul (consulta 1) e card de baixo (consulta 2)
    const cardProxima = document.getElementById("card-proxima-consulta");
    const proximaPaciente = document.getElementById("proxima-consulta-paciente");
    const proximaInfo = document.getElementById("proxima-consulta-info");
    const segundaBadge = document.getElementById("segunda-badge");
    const segundaPaciente = document.getElementById("segunda-consulta-paciente");
    const segundaInfo = document.getElementById("segunda-consulta-info");

    const nomesPlanos = {
        BRADESCO_SAUDE: "Bradesco Saúde",
        SUL_AMERICA: "SulAmérica"
    };
    const nomesEspecialidades = {
        CLINICA_GERAL: "Clínica geral"
    };

    let primeiraConsulta = null;

    if (!token) {
        window.location.href = "../index.html";
        return;
    }

    // O CSS da classe define display: flex, então o atributo hidden não esconde este card
    if (cardProxima) cardProxima.style.display = "none";

    // ---------- Utilidades ----------

    function formatarCpf(valor) {
        const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
        return d
            .replace(/^(\d{3})(\d)/, "$1.$2")
            .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
            .replace(/\.(\d{3})(\d)/, ".$1-$2");
    }

    function humanizar(texto) {
        return String(texto || "")
            .replace(/_/g, " ")
            .toLocaleLowerCase("pt-BR")
            .replace(/(^|\s)\S/g, (letra) => letra.toLocaleUpperCase("pt-BR"));
    }

    function obterDataHora(valor) {
        const data = new Date(valor);
        if (!valor || Number.isNaN(data.getTime())) {
            return { data: "Data não informada", horario: "Horário não informado" };
        }
        return {
            data: new Intl.DateTimeFormat("pt-BR", {
                weekday: "long", day: "2-digit", month: "long"
            }).format(data),
            horario: new Intl.DateTimeFormat("pt-BR", {
                hour: "2-digit", minute: "2-digit"
            }).format(data)
        };
    }

    function preencherDetalhesConsulta(elemento, consulta) {
        const dataHora = obterDataHora(consulta.dataHora);
        const detalhes = [
            ["Data", dataHora.data],
            ["Horário", dataHora.horario]
        ];
        if (consulta.especialidade) {
            detalhes.push([
                "Especialidade",
                nomesEspecialidades[consulta.especialidade] || humanizar(consulta.especialidade)
            ]);
        }
        if (consulta.planosSaude && consulta.planosSaude !== "NOT_FOUND") {
            detalhes.push([
                "Plano",
                nomesPlanos[consulta.planosSaude] || humanizar(consulta.planosSaude)
            ]);
        }

        elemento.replaceChildren(...detalhes.map(([rotulo, valor]) => {
            const linha = document.createElement("span");
            linha.className = "appointment-detail";
            const label = document.createElement("strong");
            label.textContent = `${rotulo}:`;
            linha.append(label, document.createTextNode(` ${valor}`));
            return linha;
        }));
    }

    async function lerMensagemDeErro(resposta) {
        if (resposta.status === 401 || resposta.status === 403) {
            return "Sessão expirada. Faça login novamente.";
        }
        const texto = await resposta.text().catch(() => "");
        try {
            return JSON.parse(texto).response || `Erro (HTTP ${resposta.status}).`;
        } catch (_) {
            return texto || `Erro (HTTP ${resposta.status}).`;
        }
    }

    // ---------- Estatísticas ----------

    async function carregarResumo() {
        try {
            const resposta = await fetch(`${API_URL}/med/painel/resumo`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                console.error("Falha ao carregar o resumo:", resposta.status,
                    await resposta.text().catch(() => ""));
                return;
            }

            const resumo = await resposta.json();
            totais.pacientes.textContent = String(resumo.pacientesVinculados);
            totais.consultas.textContent = String(resumo.consultasAgendadas);
            totais.atendimentos.textContent = String(resumo.atendimentosRealizados);
        } catch (erro) {
            console.error("Erro ao carregar o resumo:", erro);
        }
    }

    // ---------- Próximas consultas (card azul e card de baixo) ----------

    function preencherProximas(consultas) {
        const [primeira, segunda] = consultas;
        primeiraConsulta = primeira || null;

        // Card azul: consulta 1
        if (primeira) {
            proximaPaciente.textContent = primeira.pacienteNome;
            preencherDetalhesConsulta(proximaInfo, primeira);
            cardProxima.style.display = "flex";
        } else {
            cardProxima.style.display = "none";
        }

        // Card de baixo: consulta 2 (ou mensagem de vazio)
        if (segunda) {
            segundaBadge.style.display = "";
            segundaPaciente.textContent = segunda.pacienteNome;
            preencherDetalhesConsulta(segundaInfo, segunda);
        } else {
            segundaBadge.style.display = "none";
            if (primeira) {
                segundaPaciente.textContent = "Nenhuma outra consulta aguardando.";
                segundaInfo.textContent = "Quando houver mais uma consulta, ela aparece aqui.";
            } else {
                segundaPaciente.textContent = "Nenhuma consulta aguardando atendimento.";
                segundaInfo.textContent = "Suas próximas consultas aparecerão aqui.";
            }
        }
    }

    async function carregarProximas() {
        try {
            const resposta = await fetch(`${API_URL}/med/painel/proximas`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                console.error("Falha ao carregar as próximas consultas:", resposta.status,
                    await resposta.text().catch(() => ""));
                return;
            }

            const consultas = await resposta.json();
            preencherProximas(Array.isArray(consultas) ? consultas : []);
        } catch (erro) {
            console.error("Erro ao carregar as próximas consultas:", erro);
        }
    }

    // Guarda a consulta selecionada e abre a tela de atendimento.
    window.iniciarAtendimento = function () {
        if (!primeiraConsulta) return;
        sessionStorage.setItem("atendimentoSelecionado", JSON.stringify(primeiraConsulta));
        window.location.href = "atendimento.html";
    };

    // ---------- Busca por CPF ----------

    function linhaMensagem(texto) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 3;
        td.textContent = texto;
        tr.appendChild(td);
        return tr;
    }

    function linhaPaciente(paciente) {
        const tr = document.createElement("tr");

        const tdNome = document.createElement("td");
        tdNome.textContent = paciente.nome;
        const detalhe = document.createElement("small");
        detalhe.style.cssText = "display: block; color: var(--text-muted);";
        detalhe.textContent = `${paciente.totalConsultas} consulta(s) com você`;
        tdNome.appendChild(detalhe);

        const tdCpf = document.createElement("td");
        tdCpf.textContent = formatarCpf(paciente.cpf);

        const tdUltimo = document.createElement("td");
        if (paciente.ultimoAtendimento) {
            const dh = obterDataHora(paciente.ultimoAtendimento);
            tdUltimo.textContent = `${dh.data}, às ${dh.horario}`;
        } else {
            tdUltimo.textContent = "Nenhum atendimento ainda";
        }

        tr.append(tdNome, tdCpf, tdUltimo);
        return tr;
    }

    function mostrarNaTabela(linha) {
        tabelaBody.replaceChildren(linha);
        secaoResultado.hidden = false;
    }

    async function buscarPaciente() {
        const cpf = campoCpf.value.replace(/\D/g, "");
        if (cpf.length !== 11) {
            mostrarNaTabela(linhaMensagem("Digite um CPF válido com 11 números."));
            return;
        }

        btnBuscar.disabled = true;
        btnBuscar.textContent = "Buscando...";

        try {
            const resposta = await fetch(`${API_URL}/med/painel/pacientes/${cpf}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                mostrarNaTabela(linhaMensagem(await lerMensagemDeErro(resposta)));
                return;
            }

            mostrarNaTabela(linhaPaciente(await resposta.json()));
        } catch (erro) {
            console.error("Erro ao buscar paciente:", erro);
            mostrarNaTabela(linhaMensagem("Não foi possível buscar o paciente. Tente novamente."));
        } finally {
            btnBuscar.disabled = false;
            btnBuscar.textContent = "Buscar";
        }
    }

    function atualizarBotaoLimpar() {
        btnLimparCpf.style.display = campoCpf.value ? "flex" : "none";
    }

    function limparBusca() {
        campoCpf.value = "";
        tabelaBody.replaceChildren();
        secaoResultado.hidden = true;
        atualizarBotaoLimpar();
        campoCpf.focus();
    }

    campoCpf.addEventListener("input", () => {
        campoCpf.value = formatarCpf(campoCpf.value);
        atualizarBotaoLimpar();
    });
    campoCpf.addEventListener("keydown", (evento) => {
        if (evento.key === "Enter") buscarPaciente();
    });
    btnBuscar.addEventListener("click", buscarPaciente);
    btnLimparCpf.addEventListener("click", limparBusca);
    btnFecharBusca.addEventListener("click", limparBusca);

    carregarResumo();
    carregarProximas();
})();
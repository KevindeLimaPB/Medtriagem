(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const pacienteCpf = localStorage.getItem("userCpf");
    const token = localStorage.getItem("token");

    const cardComConsulta = document.getElementById("card-com-consulta");
    const multiplasConsultasContainer = document.getElementById("multiplas-consultas");
    const cardSemConsulta = document.getElementById("card-sem-consulta");
    const listaConsultasDashboard = document.getElementById("lista-consultas-dashboard");
    let consultasDoDashboard = [];

    if (!pacienteCpf || !token) return;

    const cpfLimpo = pacienteCpf.replace(/\D/g, "");

    async function carregarConsultasDashboard() {
        try {
            const resposta = await fetch(`${API_URL}/consulta/${cpfLimpo}`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                const detalhe = await resposta.text().catch(() => "");
                console.error("Falha ao listar consultas:", resposta.status, detalhe);
                mostrarSemConsulta();
                return;
            }

            const resultado = await resposta.json();
            console.log("Consultas recebidas:", resultado);

            const consultasRecebidas = Array.isArray(resultado)
                ? resultado
                : resultado.consultas || resultado.content || [];
            const consultas = Array.isArray(consultasRecebidas) ? consultasRecebidas : [];

            salvarIdPaciente(consultas);

            if (consultas.length === 0) {
                mostrarSemConsulta();
                return;
            }

            // Mostra apenas as consultas que NÃO estão canceladas
            const consultasAtivas = consultas
                .filter((consulta) =>
                    !ehConsultaCancelada(consulta) && !estaCanceladaLocalmente(consulta.id)
                )
                .sort((a, b) => dataEmMs(a) - dataEmMs(b));

            if (consultasAtivas.length === 0) {
                mostrarSemConsulta();
                return;
            }

            const consultasComMedicos = await completarDadosDosMedicos(consultasAtivas);
            consultasDoDashboard = consultasComMedicos;

            if (consultasComMedicos.length === 1) {
                exibirUnicaConsulta(consultasComMedicos[0]);
            } else {
                exibirMultiplasConsultas(consultasComMedicos);
            }

        } catch (erro) {
            console.error("Erro ao carregar consultas do painel:", erro);
            mostrarSemConsulta();
        }
    }

    function salvarIdPaciente(consultas) {
        const primeira = consultas.find((consulta) =>
            consulta.paciente?.id || consulta.pacienteId || consulta.idPaciente
        );
        const idPaciente = primeira?.paciente?.id || primeira?.pacienteId || primeira?.idPaciente;
        if (idPaciente != null) {
            localStorage.setItem("userId", String(idPaciente));
            localStorage.setItem("userIdTipo", "paciente");
            localStorage.setItem("userIdCpf", cpfLimpo);
        }
    }

    function dataEmMs(consulta) {
        const data = new Date(obterDataConsulta(consulta));
        return Number.isNaN(data.getTime()) ? Infinity : data.getTime();
    }

    async function completarDadosDosMedicos(consultas) {
        let medicos = [];
        try {
            const resposta = await fetch(`${API_URL}/med/buscar`);
            if (!resposta.ok) throw new Error(`Busca de médicos falhou (HTTP ${resposta.status}).`);
            const resultado = await resposta.json();
            medicos = Array.isArray(resultado) ? resultado : resultado.medicos || resultado.content || [];
        } catch (erro) {
            console.warn("Não foi possível buscar os dados completos dos médicos:", erro);
            return consultas;
        }

        return consultas.map((consulta) => {
            const referencia = consulta.medico || consulta.profissional;
            if (!referencia) return consulta;

            const referenciaCrm = normalizarChave(
                typeof referencia === "string"
                    ? referencia
                    : referencia.crm || referencia.registro || referencia.numeroConselho
            );
            const referenciaId = normalizarChave(
                typeof referencia === "object"
                    ? referencia.id || referencia.idMedico || referencia.medicoId
                    : ""
            );
            const referenciaNome = normalizarChave(
                typeof referencia === "string"
                    ? referencia
                    : referencia.nome || referencia.nomeCompleto || referencia.name
            );

            const medicoEncontrado = medicos.find((medico) =>
                referenciaCrm && normalizarChave(medico.crm) === referenciaCrm
            ) || medicos.find((medico) =>
                referenciaId && normalizarChave(medico.id || medico.idMedico || medico.medicoId) === referenciaId
            ) || medicos.find((medico) =>
                referenciaNome && normalizarChave(medico.nome || medico.nomeCompleto || medico.name) === referenciaNome
            );

            if (!medicoEncontrado) return consulta;

            const dadosOriginais = typeof referencia === "object" ? referencia : {};
            return { ...consulta, medico: { ...medicoEncontrado, ...dadosOriginais } };
        });
    }

    function normalizarChave(valor) {
        return String(valor || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
    }

    function mostrarSemConsulta() {
        if (cardComConsulta) cardComConsulta.style.display = "none";
        if (multiplasConsultasContainer) multiplasConsultasContainer.style.display = "none";
        if (cardSemConsulta) cardSemConsulta.style.display = "flex";
    }

    function exibirUnicaConsulta(c) {
        if (cardSemConsulta) cardSemConsulta.style.display = "none";
        if (multiplasConsultasContainer) multiplasConsultasContainer.style.display = "none";
        if (cardComConsulta) cardComConsulta.style.display = "flex";

        document.getElementById("appointment-date").textContent = formatarDataHora(obterDataConsulta(c));
        document.getElementById("appointment-doctor").textContent = formatarMedico(c);
        document.getElementById("appointment-location").textContent = obterLocal(c);

        const badge = cardComConsulta.querySelector(".badge-waiting");
        if (badge) atualizarStatus(badge, c);

        const btnDetalhes = document.getElementById("btn-ver-detalhes");
        if (btnDetalhes) btnDetalhes.onclick = () => abrirDetalhes(c);
    }

    function exibirMultiplasConsultas(consultas) {
        if (cardComConsulta) cardComConsulta.style.display = "none";
        if (cardSemConsulta) cardSemConsulta.style.display = "none";
        if (multiplasConsultasContainer) multiplasConsultasContainer.style.display = "block";

        if (!listaConsultasDashboard) return;
        listaConsultasDashboard.replaceChildren();

        consultas.forEach((c) => {
            const card = document.createElement("div");
            card.className = "next-appointment-card";
            card.style.cssText = "margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;";

            const info = document.createElement("div");
            info.className = "appointment-info";

            const status = document.createElement("span");
            status.className = "badge-waiting";
            atualizarStatus(status, c);

            const data = document.createElement("h2");
            data.textContent = formatarDataHora(obterDataConsulta(c));

            const medico = document.createElement("p");
            medico.textContent = formatarMedico(c);

            const local = document.createElement("p");
            local.className = "appointment-location";
            local.textContent = obterLocal(c);
            info.append(status, data, medico, local);

            const acoes = document.createElement("div");
            acoes.style.cssText = "display: flex; gap: 8px; flex-wrap: wrap;";

            const btnDetalhes = document.createElement("button");
            btnDetalhes.type = "button";
            btnDetalhes.className = "btn btn-primary";
            btnDetalhes.textContent = "Detalhes da consulta";
            btnDetalhes.addEventListener("click", () => abrirDetalhes(c));

            const btnReagendar = document.createElement("button");
            btnReagendar.type = "button";
            btnReagendar.className = "btn btn-outline";
            btnReagendar.textContent = "Reagendar";
            btnReagendar.addEventListener("click", () => window.reagendarConsulta(c.id));

            const btnCancelar = document.createElement("button");
            btnCancelar.type = "button";
            btnCancelar.className = "btn btn-danger";
            btnCancelar.style.cssText = "background-color: #B91C1C; color: white;";
            btnCancelar.textContent = "Cancelar";
            btnCancelar.addEventListener("click", () => abrirCancelamento(c));

            acoes.append(btnDetalhes, btnReagendar, btnCancelar);
            card.append(info, acoes);
            listaConsultasDashboard.appendChild(card);
        });
    }

    function abrirDetalhes(consulta) {
        sessionStorage.setItem("consultaSelecionada", JSON.stringify(consulta));
        const parametros = new URLSearchParams();
        if (consulta.id != null) parametros.set("id", consulta.id);
        const query = parametros.toString();
        window.location.href = `tela_paciente/detalhesConsulta.html${query ? `?${query}` : ""}`;
    }

    function abrirCancelamento(consulta) {
        sessionStorage.setItem("consultaSelecionada", JSON.stringify(consulta));
        const query = consulta.id != null ? `?id=${encodeURIComponent(consulta.id)}` : "";
        window.location.href = `tela_paciente/cancelarConsulta.html${query}`;
    }

    function formatarDataHora(dataStr) {
        if (!dataStr) return "Data não informada";
        const data = new Date(dataStr);
        if (Number.isNaN(data.getTime())) return String(dataStr);
        return new Intl.DateTimeFormat("pt-BR", {
            weekday: "long",
            day: "2-digit",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Sao_Paulo"
        }).format(data);
    }

    function obterDataConsulta(consulta) {
        return consulta.dia_hora || consulta.data_hora || consulta.dataHora || consulta.data;
    }

    function obterValorTexto(valor, padrao = "") {
        if (valor == null || valor === "") return padrao;
        if (typeof valor !== "object") return String(valor);
        return valor.nome || valor.name || valor.descricao || valor.label || padrao;
    }

    function obterNomeMedico(medico) {
        if (typeof medico !== "object" || medico === null) {
            return obterValorTexto(medico, "Especialista não informado");
        }

        const chavesNome = ["nome", "name", "nomeCompleto", "fullName", "nomeMedico", "medicoNome", "nomeUsuario", "nome_medico"];
        for (const chave of chavesNome) {
            const nome = medico[chave];
            if (typeof nome === "string" && nome.trim()) return nome.trim();
            if (nome && typeof nome === "object") {
                const nomeAninhado = obterNomeMedico(nome);
                if (nomeAninhado !== "Especialista cadastrado") return nomeAninhado;
            }
        }

        for (const chave of ["usuario", "user", "medico", "profissional", "dadosMedico"]) {
            if (typeof medico[chave] === "string" && medico[chave].trim()) {
                return medico[chave].trim();
            }
            if (medico[chave] && typeof medico[chave] === "object") {
                const nomeAninhado = obterNomeMedico(medico[chave]);
                if (nomeAninhado !== "Especialista cadastrado") return nomeAninhado;
            }
        }

        const crm = medico.crm || medico.registro || medico.numeroConselho;
        if (!crm) return "Especialista cadastrado";
        const registro = String(crm).trim();
        const registroFormatado = /^CRM(?:[-\s]|$)/i.test(registro) ? registro : `CRM ${registro}`;
        return `Especialista (${registroFormatado})`;
    }

    function formatarMedico(consulta) {
        const medico = consulta.medico || consulta.profissional || consulta.medicoNome || consulta.nomeMedico;
        const nome = obterNomeMedico(medico);
        const especialidade = obterValorTexto(
            consulta.especialidade || consulta.especialidadeConsulta || medico?.especialidade
        );
        return `Dr(a). ${nome}${especialidade ? ` · ${especialidade}` : ""}`;
    }

    function obterLocal(consulta) {
        const medico = consulta.medico || consulta.profissional;
        const endereco = consulta.local || consulta.endereco || medico?.endereco || medico?.enderecoCompleto;
        const enderecoTexto = obterValorTexto(endereco);
        if (enderecoTexto) return enderecoTexto;

        if (endereco && typeof endereco === "object") {
            const partesEndereco = [endereco.rua, endereco.logradouro, endereco.numero,
                endereco.bairro, endereco.cidade, endereco.estado].filter(Boolean);
            if (partesEndereco.length) return partesEndereco.join(", ");
        }

        const partesMedico = [medico?.rua || medico?.logradouro, medico?.numero,
            medico?.bairro, medico?.cidade, medico?.estado].filter(Boolean);
        return partesMedico.length ? partesMedico.join(", ") : "Local não informado";
    }

    function atualizarStatus(elemento, consulta) {
        const status = obterValorTexto(consulta.status || consulta.estado || consulta.situacao);
        const textoStatus = status
            ? status.replace(/_/g, " ").toLocaleLowerCase("pt-BR").replace(/^./, (letra) => letra.toLocaleUpperCase("pt-BR"))
            : "Em aguardo";
        elemento.textContent = textoStatus;
        elemento.classList.toggle("badge-cancelled", ehConsultaCancelada(consulta));
    }

    function ehConsultaCancelada(consulta) {
        const status = obterValorTexto(consulta.status || consulta.estado || consulta.situacao);
        return Boolean(consulta.canceladaEm) || /cancelad/i.test(status);
    }

    function estaCanceladaLocalmente(idConsulta) {
        if (idConsulta == null) return false;
        try {
            const canceladas = JSON.parse(localStorage.getItem("medtriageConsultasCanceladas") || "{}");
            return Object.prototype.hasOwnProperty.call(canceladas, String(idConsulta));
        } catch (erro) {
            console.error("Não foi possível verificar consultas canceladas localmente:", erro);
            return false;
        }
    }

    window.cancelarConsulta = function (idConsulta) {
        const query = idConsulta != null ? `?id=${encodeURIComponent(idConsulta)}` : "";
        window.location.href = `tela_paciente/cancelarConsulta.html${query}`;
    };

    window.reagendarConsulta = function (idConsulta) {
        const consulta = idConsulta != null
            ? consultasDoDashboard.find((c) => String(c.id) === String(idConsulta))
            : null;

        if (consulta) {
            sessionStorage.setItem("consultaSelecionada", JSON.stringify(consulta));
        }

        const query = idConsulta != null ? `?id=${encodeURIComponent(idConsulta)}` : "";
        window.location.href = `tela_paciente/reagendar.html${query}`;
    };

    carregarConsultasDashboard();
})();
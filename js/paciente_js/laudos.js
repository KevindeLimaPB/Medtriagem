(() => {
    const API_URL = "https://triagemapi-production.up.railway.app";
    const token = localStorage.getItem("token");

    const containerLista = document.getElementById("lista-laudos");
    const estadoVazio = document.getElementById("laudos-vazio");

    if (!token) {
        window.location.href = "../index.html";
        return;
    }

    function formatarDataHora(valor) {
        const data = new Date(valor);
        if (!valor || Number.isNaN(data.getTime())) return "Data não informada";
        return new Intl.DateTimeFormat("pt-BR", {
            weekday: "long", day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
        }).format(data);
    }

    async function carregarLaudos() {
        try {
            console.log("A carregar laudos do paciente...");
            const resposta = await fetch(`${API_URL}/pac/laudos`, {
                headers: { Authorization: `Bearer ${token}` },
                cache: "no-store"
            });

            if (!resposta.ok) {
                console.error("Erro na resposta da API:", resposta.status);
                renderizarLaudos([]);
                return;
            }

            const laudos = await resposta.json();
            console.log("Laudos recebidos do servidor:", laudos);
            renderizarLaudos(laudos);
        } catch (erro) {
            console.error("Erro de conexão ao buscar laudos:", erro);
            renderizarLaudos([]);
        }
    }

    function baixarLaudoTxt(l) {
        const conteudo = `========================================
             MEDTRIAGE - LAUDO MÉDICO
========================================

Data/Horário: ${formatarDataHora(l.dataHora)}
Médico(a): Dr(a). ${l.medicoNome || "Não informado"}
CRM: ${l.medicoCrm || "Não informado"}
Especialidade: ${l.especialidade || "Clínica Geral"}

----------------------------------------
MOTIVO DA CONSULTA:
${l.motivo || "Não informado"}

----------------------------------------
LAUDO / PRESCRIÇÃO:
${l.laudoOuPrescricao || "Nenhum laudo detalhado registrado."}

========================================
Documento gerado eletronicamente pelo MedTriage.`;

        const blob = new Blob([conteudo], { type: "text/plain;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Laudo_Consulta_${l.id || "geral"}_${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    function renderizarLaudos(laudos) {
        if (!containerLista) return;
        containerLista.replaceChildren();

        if (!laudos || laudos.length === 0) {
            if (estadoVazio) estadoVazio.style.display = "block";
            return;
        }

        if (estadoVazio) estadoVazio.style.display = "none";

        laudos.forEach(l => {
            const card = document.createElement("div");
            card.style.cssText = "background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);";

            const textoResumo = l.laudoOuPrescricao ? String(l.laudoOuPrescricao) : "Nenhum laudo detalhado registrado.";

            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                    <div>
                        <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main);">Dr(a). ${l.medicoNome || "Médico"}</h3>
                        <small style="color: var(--text-muted);">Especialidade: ${l.especialidade || "N/A"} | CRM: ${l.medicoCrm || "N/A"}</small>
                    </div>
                    <span style="padding: 4px 10px; border-radius: 12px; font-size: 0.85rem; font-weight: 500; background: #e0f2fe; color: #0369a1;">
                        Finalizada
                    </span>
                </div>
                <div style="font-size: 0.95rem; color: var(--text-main); margin-bottom: 8px;">
                    <strong>Data:</strong> ${formatarDataHora(l.dataHora)}
                </div>
                <div style="font-size: 0.95rem; color: var(--text-muted); margin-bottom: 16px;">
                    <strong>Resumo:</strong> ${textoResumo.length > 120 ? textoResumo.slice(0, 120) + "..." : textoResumo}
                </div>
                <button type="button" class="btn btn-primary btn-baixar" style="width: auto; padding: 8px 16px; font-size: 0.9rem; cursor: pointer;">
                    📥 Baixar Laudo (.txt)
                </button>
            `;

            card.querySelector(".btn-baixar").addEventListener("click", () => baixarLaudoTxt(l));
            containerLista.appendChild(card);
        });
    }

    carregarLaudos();
})();
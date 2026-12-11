const firebaseConfig = {
    apiKey: "AIzaSyD_UickZS_9DvmT0qSxc0S_SUl-a96ZgOQ",
    authDomain: ["agenda-mocas", "firebaseapp.com"].join("."),
    projectId: "agenda-mocas",
    storageBucket: ["agenda-mocas", "firebasestorage.app"].join("."),
    messagingSenderId: "614452278248",
    appId: "1:614452278248:web:75396a631ac69bc509aa5d",
    measurementId: "G-PW1R347WQG"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Senhas de acesso por unidade (altere como preferir)
const SENHAS_UNIDADES = {
    unidade1: "americana1",
    unidade2: "americana2",
    unidade3: "carioba1",
    unidade4: "novaodessa1",
    unidade5: "sbarbara1"
};
const SENHA_MESTRE_ESTACA = "estaca2027";

document.addEventListener('DOMContentLoaded', () => {
    const unidadeSelect = document.getElementById('unidadeSelect');
    const boxLoginUnidade = document.getElementById('boxLoginUnidade');
    const conteudoPrivado = document.getElementById('conteudoPrivado');
    const senhaUnidadeInput = document.getElementById('senhaUnidadeInput');
    const btnEntrarUnidade = document.getElementById('btnEntrarUnidade');
    const erroSenhaMsg = document.getElementById('erroSenhaMsg');

    const agendaForm = document.getElementById('agendaForm');
    const listaAgendas = document.getElementById('listaAgendas');
    const dataDomingoInput = document.getElementById('dataDomingo');
    const boxTemaMocas = document.getElementById('boxTemaMocas');
    const incluirTemaMocas = document.getElementById('incluirTemaMocas');

    const editIdInput = document.getElementById('editId');
    const formTitulo = document.getElementById('formTitulo');
    const btnSalvar = document.getElementById('btnSalvar');
    const btnCancelarEdicao = document.getElementById('btnCancelarEdicao');

    const aniversarioForm = document.getElementById('aniversarioForm');
    const exibicaoAniversariantes = document.getElementById('exibicaoAniversariantes');
    const tituloMesSalvo = document.getElementById('tituloMesSalvo');
    const textoNomesSalvos = document.getElementById('textoNomesSalvos');
    const diasRestantesAniv = document.getElementById('diasRestantesAniv');
    const btnEditarAniv = document.getElementById('btnEditarAniv');
    const btnLimparAniv = document.getElementById('btnLimparAniv');

    const TRINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000;
    let unidadeAutenticada = null;
    let agendasCache = [];
    let anivAtualCache = null;

    function verificarAcesso() {
        const unidadeAtual = unidadeSelect.value;
        if (unidadeAtual === 'Ala') {
            boxLoginUnidade.style.display = 'none';
            conteudoPrivado.style.display = 'none';
            return;
        }
        if (unidadeAutenticada === unidadeAtual || unidadeAutenticada === 'MESTRE') {
            boxLoginUnidade.style.display = 'none';
            conteudoPrivado.style.display = 'block';
            carregarDadosDaNuvem();
        } else {
            boxLoginUnidade.style.display = 'block';
            conteudoPrivado.style.display = 'none';
            senhaUnidadeInput.value = '';
            erroSenhaMsg.style.display = 'none';
        }
    }

    verificarAcesso();


    btnEntrarUnidade.addEventListener('click', tentarLogin);
    senhaUnidadeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') tentarLogin();
    });

    function tentarLogin() {
        const unidadeAtual = unidadeSelect.value;
        const senhaDigitada = senhaUnidadeInput.value.trim();

        if (senhaDigitada === SENHA_MESTRE_ESTACA) {
            unidadeAutenticada = 'MESTRE';
            verificarAcesso();
        } else if (senhaDigitada === SENHAS_UNIDADES[unidadeAtual]) {
            unidadeAutenticada = unidadeAtual;
            verificarAcesso();
        } else {
            erroSenhaMsg.style.display = 'block';
        }
    }

    unidadeSelect.addEventListener('change', () => {
        cancelarEdicao();
        if (unidadeAutenticada !== 'MESTRE') {
            unidadeAutenticada = null;
        }
        verificarAcesso();
    });

    async function carregarDadosDaNuvem() {
        const unidadeAtual = unidadeSelect.value;
        const agora = Date.now();
        listaAgendas.textContent = 'Carregando agendas...';

        try {
            const snapAgendas = await db.collection('agendas').where('unidade', '==', unidadeAtual).get();
            agendasCache = [];

            for (const doc of snapAgendas.docs) {
                const dado = doc.data();
                if ((agora - dado.criadoEm) >= TRINTA_DIAS_MS) {
                    await db.collection('agendas').doc(doc.id).delete();
                } else {
                    agendasCache.push({ docId: doc.id, ...dado });
                }
            }
            renderizarAgendas();

            const docAniv = await db.collection('aniversariantes').doc(unidadeAtual).get();
            if (docAniv.exists) {
                const dadoAniv = docAniv.data();
                if ((agora - dadoAniv.criadoEm) >= TRINTA_DIAS_MS) {
                    await db.collection('aniversariantes').doc(unidadeAtual).delete();
                    anivAtualCache = null;
                } else {
                    anivAtualCache = dadoAniv;
                }
            } else {
                anivAtualCache = null;
            }
            renderizarAniversariantes();
        } catch (erro) {
            console.error('Erro ao conectar com Firebase:', erro);
            listaAgendas.textContent = 'Erro ao carregar dados do Firebase.';
        }
    }

    dataDomingoInput.addEventListener('change', verificarQuartoDomingo);

    function verificarQuartoDomingo() {
        const valorData = dataDomingoInput.value;
        if (!valorData) {
            boxTemaMocas.style.display = 'none';
            return;
        }
        const [ano, mes, dia] = valorData.split('-').map(Number);
        const dataObj = new Date(ano, mes - 1, dia);
        const ehDomingo = dataObj.getDay() === 0;
        const ehQuartaSemana = dia >= 22 && dia <= 28;

        if (ehDomingo && ehQuartaSemana) {
            boxTemaMocas.style.display = 'block';
            incluirTemaMocas.checked = true;
        } else {
            boxTemaMocas.style.display = 'none';
            incluirTemaMocas.checked = false;
        }
    }
    agendaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        btnSalvar.disabled = true;
        btnSalvar.textContent = 'Salvando...';

        const docIdEdicao = editIdInput.value;
        const ehQuarto = boxTemaMocas.style.display === 'block' && incluirTemaMocas.checked;

        const dadosAgenda = {
            criadoEm: Date.now(),
            unidade: unidadeSelect.value,
            preside: document.getElementById('preside').value,
            dataDomingo: dataDomingoInput.value,
            dirige: document.getElementById('dirige').value,
            temaMocas: ehQuarto,
            jovemTema: ehQuarto ? document.getElementById('jovemTema').value : '',
            boasVindas: document.getElementById('boasVindas').value,
            anuncios: document.getElementById('anuncios').value,
            oracaoAbertura: document.getElementById('oracaoAbertura').value,
            debatePor: document.getElementById('debatePor').value,
            oracaoFinal: document.getElementById('oracaoFinal').value
        };

        try {
            if (docIdEdicao) {
                await db.collection('agendas').doc(docIdEdicao).set(dadosAgenda);
                cancelarEdicao();
            } else {
                await db.collection('agendas').add(dadosAgenda);
                agendaForm.reset();
                boxTemaMocas.style.display = 'none';
            }
            await carregarDadosDaNuvem();
        } catch (erro) {
            alert('Erro ao salvar na nuvem: ' + erro.message);
        } finally {
            btnSalvar.disabled = false;
            btnSalvar.textContent = 'Salvar Agenda';
        }
    });

    btnCancelarEdicao.addEventListener('click', cancelarEdicao);

    function cancelarEdicao() {
        editIdInput.value = '';
        agendaForm.reset();
        boxTemaMocas.style.display = 'none';
        formTitulo.textContent = 'Preencher Agenda';
        btnSalvar.textContent = 'Salvar Agenda';
        btnCancelarEdicao.style.display = 'none';
    }

    window.editarAgenda = function (docId) {
        const agenda = agendasCache.find(item => item.docId === docId);
        if (!agenda) return;

        editIdInput.value = agenda.docId;
        document.getElementById('preside').value = agenda.preside;
        dataDomingoInput.value = agenda.dataDomingo;
        document.getElementById('dirige').value = agenda.dirige;
        document.getElementById('boasVindas').value = agenda.boasVindas;
        document.getElementById('anuncios').value = agenda.anuncios;
        document.getElementById('oracaoAbertura').value = agenda.oracaoAbertura;
        document.getElementById('debatePor').value = agenda.debatePor;
        document.getElementById('oracaoFinal').value = agenda.oracaoFinal;

        verificarQuartoDomingo();
        if (agenda.temaMocas) {
            boxTemaMocas.style.display = 'block';
            incluirTemaMocas.checked = true;
            document.getElementById('jovemTema').value = agenda.jovemTema || '';
        }

        formTitulo.textContent = 'Editando Agenda';
        btnSalvar.textContent = 'Atualizar e Substituir Agenda';
        btnCancelarEdicao.style.display = 'inline-block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.excluirAgenda = async function (docId) {
        if (confirm('Tem certeza que deseja excluir esta agenda?')) {
            await db.collection('agendas').doc(docId).delete();
            await carregarDadosDaNuvem();
        }
    };

    aniversarioForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const unidadeAtual = unidadeSelect.value;
        const dadosAniv = {
            criadoEm: Date.now(),
            mes: document.getElementById('mesAniversario').value,
            nomes: document.getElementById('listaNomesAniversario').value
        };

        await db.collection('aniversariantes').doc(unidadeAtual).set(dadosAniv);
        aniversarioForm.reset();
        await carregarDadosDaNuvem();
    });

    btnEditarAniv.addEventListener('click', () => {
        if (!anivAtualCache) return;
        document.getElementById('mesAniversario').value = anivAtualCache.mes;
        document.getElementById('listaNomesAniversario').value = anivAtualCache.nomes;
        exibicaoAniversariantes.style.display = 'none';
        aniversarioForm.style.display = 'block';
    });

    btnLimparAniv.addEventListener('click', async () => {
        if (confirm('Deseja apagar os aniversariantes atuais para cadastrar um novo mês?')) {
            await db.collection('aniversariantes').doc(unidadeSelect.value).delete();
            await carregarDadosDaNuvem();
        }
    });

    function renderizarAniversariantes() {
        if (anivAtualCache) {
            aniversarioForm.style.display = 'none';
            exibicaoAniversariantes.style.display = 'block';
            tituloMesSalvo.textContent = 'Mês de ' + anivAtualCache.mes;
            textoNomesSalvos.textContent = anivAtualCache.nomes;
            diasRestantesAniv.textContent = 'Expira em ' + calcularDiasRestantes(anivAtualCache.criadoEm) + ' dia(s)';
        } else {
            aniversarioForm.style.display = 'block';
            exibicaoAniversariantes.style.display = 'none';
        }
    }

    function formatarData(dataISO) {
        if (!dataISO) return '';
        const [ano, mes, dia] = dataISO.split('-');
        return dia + '/' + mes + '/' + ano;
    }

    function calcularDiasRestantes(criadoEm) {
        const restanteMs = (criadoEm + TRINTA_DIAS_MS) - Date.now();
        const dias = Math.ceil(restanteMs / (1000 * 60 * 60 * 24));
        return dias > 0 ? dias : 0;
    }

    function criarParagrafo(rotulo, valor) {
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = rotulo + ' ';
        p.appendChild(strong);
        p.appendChild(document.createTextNode(valor));
        return p;
    }

    function renderizarAgendas() {
        const ordenadas = [...agendasCache].sort((a, b) => new Date(b.dataDomingo) - new Date(a.dataDomingo));
        listaAgendas.innerHTML = '';

        if (ordenadas.length === 0) {
            const msg = document.createElement('p');
            msg.className = 'vazio-msg';
            msg.textContent = 'Nenhuma agenda salva para esta unidade nos últimos 30 dias.';
            listaAgendas.appendChild(msg);
            return;
        }

        ordenadas.forEach(agenda => {
            const diasRestantes = calcularDiasRestantes(agenda.criadoEm);
            const card = document.createElement('div');
            card.className = 'agenda-item';

            const tituloCard = document.createElement('div');
            tituloCard.className = 'agenda-item-header';

            const spanData = document.createElement('span');
            spanData.className = 'agenda-data';
            spanData.textContent = 'Domingo: ' + formatarData(agenda.dataDomingo);

            const spanDias = document.createElement('span');
            spanDias.className = 'dias-restantes';
            spanDias.textContent = 'Expira em ' + diasRestantes + ' dia(s)';

            tituloCard.appendChild(spanData);
            tituloCard.appendChild(spanDias);

            const detalhes = document.createElement('div');
            detalhes.className = 'agenda-detalhes';

            detalhes.appendChild(criarParagrafo('Preside:', agenda.preside + '  |  Dirige: ' + agenda.dirige));

            if (agenda.temaMocas) {
                const badge = document.createElement('div');
                badge.className = 'badge-tema';
                badge.textContent = '✨ 4º Domingo: Tema das Moças' + (agenda.jovemTema ? ' — Recitado por: ' + agenda.jovemTema : '');
                detalhes.appendChild(badge);
            }
            if (agenda.boasVindas) {
                detalhes.appendChild(criarParagrafo('Boas-vindas e reconhecimentos:', agenda.boasVindas));
            }
            if (agenda.anuncios) {
                detalhes.appendChild(criarParagrafo('Anúncios:', agenda.anuncios));
            }
            detalhes.appendChild(criarParagrafo('Oração de abertura:', agenda.oracaoAbertura));
            detalhes.appendChild(criarParagrafo('Debate conduzido por:', agenda.debatePor));
            detalhes.appendChild(criarParagrafo('Oração final:', agenda.oracaoFinal));

            const acoes = document.createElement('div');
            acoes.className = 'acoes-card';

            const btnEd = document.createElement('button');
            btnEd.className = 'btn-editar';
            btnEd.textContent = 'Editar';
            btnEd.onclick = () => editarAgenda(agenda.docId);

            const btnEx = document.createElement('button');
            btnEx.className = 'btn-excluir';
            btnEx.textContent = 'Excluir';
            btnEx.onclick = () => excluirAgenda(agenda.docId);

            acoes.appendChild(btnEd);
            acoes.appendChild(btnEx);

            card.appendChild(tituloCard);
            card.appendChild(detalhes);
            card.appendChild(acoes);
            listaAgendas.appendChild(card);
        });
    }
});

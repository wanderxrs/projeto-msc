import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
    buscarPublicacoesDaComunidade,
    curtirPublicacao,
    buscarComunidade
} from "../../api";

import { BsPlusLg } from "react-icons/bs";
import { FaHome } from "react-icons/fa";

import Publicacao from "../../components/PublicaçãoComponente/Publicacao";
import ModalApagarPublicacao from "../../modals/Publicacoes/ModalApagarPublicacao";
import ModalPublicacao from "../../modals/Publicacoes/modalPublicacao";

import "./ComunidadeTela.css";

import CabecalhoComunidade from "../../components/CabecalhoComunidade/CabecalhoComunidade";

function ComunidadeTela() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [publicacoes, setPublicacoes] = useState([]);
    const [curtidas, setCurtidas] = useState({});
    const [modalAberto, setModalAberto] = useState(false);
    const [publicacaoSelecionada, setPublicacaoSelecionada] = useState(null);
    const [comunidade, setComunidade] = useState(null);

    // Impede múltiplas requisições simultâneas de curtida
    const curtidasPendentes = useRef(new Set());

    // Busca as informações da comunidade
    async function buscarDadosComunidade() {
        try {
            const response = await buscarComunidade(id);
            setComunidade(response.data);
        } catch (erro) {
            console.error(
                "Erro ao carregar comunidade:",
                erro.response?.data || erro.message
            );
        }
    }

    // Busca as publicações da comunidade
    async function buscarPublicacoes() {
        try {
            const response = await buscarPublicacoesDaComunidade(id);

            const lista = Array.isArray(response.data)
                ? response.data
                : [];

            setPublicacoes(lista);

            const estadoCurtidas = {};

            lista.forEach((publicacao) => {
                estadoCurtidas[publicacao.id] =
                    publicacao.curtida_usuario === true ||
                    publicacao.curtida_usuario === 1;
            });

            setCurtidas(estadoCurtidas);
        } catch (erro) {
            console.error(
                "Erro ao carregar publicações:",
                erro.response?.data || erro.message
            );
        }
    }

    // Carrega os dados quando a comunidade muda
    useEffect(() => {
        setComunidade(null);
        setPublicacoes([]);
        setCurtidas({});
        setPublicacaoSelecionada(null);

        buscarDadosComunidade();
        buscarPublicacoes();

    }, [id]);

    // Curtida otimista: atualiza a interface antes do backend
    async function handleCurtir(publicacaoId) {

        // Evita cliques repetidos enquanto a requisição está pendente
        if (curtidasPendentes.current.has(publicacaoId)) {
            return;
        }

        curtidasPendentes.current.add(publicacaoId);

        // Guarda o estado anterior para possível rollback
        const curtidaAnterior = Boolean(curtidas[publicacaoId]);

        const publicacaoAnterior = publicacoes.find(
            (publicacao) => publicacao.id === publicacaoId
        );

        const quantidadeAnterior =
            Number(publicacaoAnterior?.total_curtidas) || 0;

        // Calcula o novo estado da curtida
        const novoValor = !curtidaAnterior;

        // Atualiza o coração instantaneamente
        setCurtidas((anteriores) => ({
            ...anteriores,
            [publicacaoId]: novoValor
        }));

        // Atualiza o contador instantaneamente
        setPublicacoes((anteriores) =>
            anteriores.map((publicacao) => {
                if (publicacao.id !== publicacaoId) {
                    return publicacao;
                }

                const quantidadeAtual =
                    Number(publicacao.total_curtidas) || 0;

                return {
                    ...publicacao,
                    total_curtidas: novoValor
                        ? quantidadeAtual + 1
                        : Math.max(0, quantidadeAtual - 1)
                };
            })
        );

        try {
            // Envia a requisição ao backend em segundo plano
            await curtirPublicacao(publicacaoId);

        } catch (erro) {

            console.error(
                "Erro ao curtir publicação:",
                erro.response?.data || erro.message
            );

            // ROLLBACK: desfaz a curtida caso a API falhe
            setCurtidas((anteriores) => ({
                ...anteriores,
                [publicacaoId]: curtidaAnterior
            }));

            setPublicacoes((anteriores) =>
                anteriores.map((publicacao) => {
                    if (publicacao.id !== publicacaoId) {
                        return publicacao;
                    }

                    return {
                        ...publicacao,
                        total_curtidas: quantidadeAnterior
                    };
                })
            );

        } finally {

            // Libera a publicação para novas curtidas
            curtidasPendentes.current.delete(publicacaoId);
        }
    }

    // Abre o modal de exclusão
    function abrirModalApagar(publicacao) {
        setPublicacaoSelecionada(publicacao);
    }

    // Fecha o modal de exclusão
    function fecharModalApagar() {
        setPublicacaoSelecionada(null);
    }

    // Verifica se o usuário é criador da comunidade
    const ehCriadorComunidade =
        comunidade?.eh_criador === true;

    return (
        <div className="comunidade-tela">

            <div className="conteudo-comunidade">

                {/* FEED DA COMUNIDADE */}
                <main className="feed-comunidade">

                    {publicacoes.length === 0 ? (
                        <p>
                            Ainda não há publicações nesta comunidade.
                        </p>
                    ) : (
                        publicacoes.map((publicacao) => {

                            // Verifica se é autor da publicação
                            const ehAutor =
                                publicacao.eh_dono === true;

                            // Autor ou criador podem excluir
                            const podeApagar =
                                ehAutor || ehCriadorComunidade;

                            return (
                                <Publicacao
                                    key={publicacao.id}
                                    publicacao={publicacao}
                                    curtido={Boolean(
                                        curtidas[publicacao.id]
                                    )}
                                    onCurtir={handleCurtir}
                                    podeExcluir={podeApagar}
                                    onExcluir={abrirModalApagar}
                                />
                            );
                        })
                    )}

                </main>

                {/* LATERAL DA COMUNIDADE */}
                <aside className="lateral-comunidade">

                    <CabecalhoComunidade />

                </aside>

            </div>

            {/* BOTÃO FLUTUANTE DE VOLTAR PARA HOME */}
            <button
                className="botao-home-comunidade"
                type="button"
                onClick={() => navigate("/home")}
                aria-label="Voltar para a Home"
                title="Voltar para a Home"
            >
                <FaHome />
            </button>

            {/* BOTÃO FLUTUANTE DE PUBLICAÇÃO */}
            <button
                className="botao-publicar-comunidade"
                type="button"
                onClick={() => setModalAberto(true)}
                aria-label="Fazer publicação"
                title="Fazer publicação"
            >
                <BsPlusLg />
            </button>

            {/* MODAL PARA CRIAR PUBLICAÇÃO */}
            {modalAberto && (
                <ModalPublicacao
                    onClose={() => setModalAberto(false)}
                    onPublicacaoCriada={() => {
                        setModalAberto(false);
                        buscarPublicacoes();
                    }}
                    comunidadeId={id}
                />
            )}

            {/* MODAL PARA APAGAR PUBLICAÇÃO */}
            {publicacaoSelecionada && (
                <ModalApagarPublicacao
                    publicacao={publicacaoSelecionada}
                    onClose={fecharModalApagar}
                    onPublicacaoApagada={() => {
                        fecharModalApagar();
                        buscarPublicacoes();
                    }}
                />
            )}

        </div>
    );
}

export default ComunidadeTela;

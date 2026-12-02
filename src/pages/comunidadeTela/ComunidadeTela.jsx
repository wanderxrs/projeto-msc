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

    const curtidasPendentes = useRef(new Set());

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

    useEffect(() => {
        setComunidade(null);
        setPublicacoes([]);
        setCurtidas({});
        setPublicacaoSelecionada(null);

        buscarDadosComunidade();
        buscarPublicacoes();

    }, [id]);

    async function handleCurtir(publicacaoId) {

        if (curtidasPendentes.current.has(publicacaoId)) {
            return;
        }

        curtidasPendentes.current.add(publicacaoId);

        const curtidaAnterior = Boolean(curtidas[publicacaoId]);

        const publicacaoAnterior = publicacoes.find(
            (publicacao) => publicacao.id === publicacaoId
        );

        const quantidadeAnterior =
            Number(publicacaoAnterior?.total_curtidas) || 0;

        const novoValor = !curtidaAnterior;

        setCurtidas((anteriores) => ({
            ...anteriores,
            [publicacaoId]: novoValor
        }));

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
            await curtirPublicacao(publicacaoId);

        } catch (erro) {

            console.error(
                "Erro ao curtir publicação:",
                erro.response?.data || erro.message
            );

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

            curtidasPendentes.current.delete(publicacaoId);
        }
    }

    function abrirModalApagar(publicacao) {
        setPublicacaoSelecionada(publicacao);
    }

    function fecharModalApagar() {
        setPublicacaoSelecionada(null);
    }

    const ehCriadorComunidade =
        comunidade?.eh_criador === true;

    return (
        <div className="comunidade-tela">

            <div className="conteudo-comunidade">

                <main className="feed-comunidade">

                    {publicacoes.length === 0 ? (
                        <p>
                            Ainda não há publicações nesta comunidade.
                        </p>
                    ) : (
                        publicacoes.map((publicacao) => {

                            const ehAutor =
                                publicacao.eh_dono === true;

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

                <aside className="lateral-comunidade">

                    <CabecalhoComunidade />

                </aside>

            </div>

            <button
                className="botao-home-comunidade"
                type="button"
                onClick={() => navigate("/home")}
                aria-label="Voltar para a Home"
                title="Voltar para a Home"
            >
                <FaHome />
            </button>

            <button
                className="botao-publicar-comunidade"
                type="button"
                onClick={() => setModalAberto(true)}
                aria-label="Fazer publicação"
                title="Fazer publicação"
            >
                <BsPlusLg />
            </button>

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
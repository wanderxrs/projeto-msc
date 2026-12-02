import { useEffect, useState, useRef } from "react";
import {
    carregarPublicacoes,
    carregarPublicacoesSeguindo,
    curtirPublicacao,
    carregarPerfil
} from "../../api";
import "./home.css";
import ComunidadesRecomendadas from "../../components/ComunidadesRecomendadas/ComunidadesRecomendadas";
import PerfilComponente from "../../components/PerfilComponente/PerfilComponente";
import { FaUserGroup } from "react-icons/fa6";
import { IoAdd } from "react-icons/io5";
import { PiMusicNotesFill } from "react-icons/pi";
import { ImHeadphones } from "react-icons/im";
import Publicacao from "../../components/PublicaçãoComponente/Publicacao";
import ModalApagarPublicacao from "../../modals/Publicacoes/ModalApagarPublicacao";
import CriarComunidadeModal from "../../modals/Comunidade/criarComunidadeModal";

function Home() {
    const [modalCriarComunidadeAberto, setModalCriarComunidadeAberto] = useState(false);
    const [publicacoes, setPublicacoes] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [erroCurtida, setErroCurtida] = useState("");
    const [curtidas, setCurtidas] = useState({});
    const [abaAtiva, setAbaAtiva] = useState("descobrir");
    const [segueComunidades, setSegueComunidades] = useState(true);
    const [publicacaoSelecionada, setPublicacaoSelecionada] = useState(null);
    const curtidasPendentes = useRef(new Set());
    const [painelAberto, setPainelAberto] = useState(null);

    const [fotoPerfil, setFotoPerfil] = useState("/avatar-padrao.png");

    useEffect(() => {
        async function buscarPerfil() {
            try {
                const resposta = await carregarPerfil();

                setFotoPerfil(resposta.data.foto_url || "/avatar-padrao.png");
            } catch (erro) {
                console.error(
                    "Erro ao carregar foto de perfil:",
                    erro
                );
            }
        }

        buscarPerfil();
    }, []);

    async function buscarPublicacoes() {
        setCarregando(true);
        setErro("");

        try {
            let resposta;
            let lista = [];

            if (abaAtiva === "descobrir") {
                resposta = await carregarPublicacoes();

                lista = Array.isArray(resposta.data)
                    ? resposta.data
                    : resposta.data.publicacoes || [];

            } else {
                resposta = await carregarPublicacoesSeguindo();

                const dados = resposta.data;

                if (Array.isArray(dados)) {
                    lista = dados;

                    if (lista.length > 0) {
                        setSegueComunidades(true);
                    }

                } else {
                    lista = dados.publicacoes || [];

                    setSegueComunidades(
                        dados.segueComunidades ?? true
                    );
                }
            }

            setPublicacoes(lista);

            const estadoCurtidas = {};

            lista.forEach((publicacao) => {
                estadoCurtidas[publicacao.id] =
                    Boolean(publicacao.curtida_usuario);
            });

            setCurtidas((anteriores) => ({
                ...anteriores,
                ...estadoCurtidas
            }));

        } catch (erro) {
            console.error(erro);

            setErro(
                "Não foi possível carregar as publicações. Tente novamente."
            );

        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        buscarPublicacoes();
    }, [abaAtiva]);

    async function handleCurtir(publicacao_id) {

        // Evita cliques repetidos enquanto a requisição está pendente.
        if (curtidasPendentes.current.has(publicacao_id)) {
            return;
        }

        curtidasPendentes.current.add(publicacao_id);

        setErroCurtida("");

        // Guarda o estado anterior para poder restaurá-lo se houver erro.
        const curtidoAnterior = Boolean(curtidas[publicacao_id]);

        const publicacaoAnterior = publicacoes.find(
            (publicacao) => publicacao.id === publicacao_id
        );

        const totalAnterior = Number(
            publicacaoAnterior?.total_curtidas
        ) || 0;

        const novoEstadoCurtida = !curtidoAnterior;

        const novoTotalCurtidas = Math.max(
            0,
            totalAnterior + (novoEstadoCurtida ? 1 : -1)
        );

    
        

        setCurtidas((anteriores) => ({
            ...anteriores,
            [publicacao_id]: novoEstadoCurtida
        }));

        setPublicacoes((anteriores) =>
            anteriores.map((publicacao) => {
                if (publicacao.id !== publicacao_id) {
                    return publicacao;
                }

                return {
                    ...publicacao,
                    total_curtidas: novoTotalCurtidas
                };
            })
        );


        try {
            const resposta = await curtirPublicacao(publicacao_id);

            const {
                curtido,
                total_curtidas
            } = resposta.data;

            const curtidoConfirmado =
                curtido ?? novoEstadoCurtida;

            const totalConfirmado =
                total_curtidas ?? novoTotalCurtidas;

            setCurtidas((anteriores) => ({
                ...anteriores,
                [publicacao_id]: curtidoConfirmado
            }));

            setPublicacoes((anteriores) =>
                anteriores.map((publicacao) => {
                    if (publicacao.id !== publicacao_id) {
                        return publicacao;
                    }

                    return {
                        ...publicacao,
                        total_curtidas: totalConfirmado
                    };
                })
            );

        } catch (erro) {
            console.error(
                "Erro ao curtir publicação:",
                erro
            );


            setCurtidas((anteriores) => ({
                ...anteriores,
                [publicacao_id]: curtidoAnterior
            }));

            setPublicacoes((anteriores) =>
                anteriores.map((publicacao) => {
                    if (publicacao.id !== publicacao_id) {
                        return publicacao;
                    }

                    return {
                        ...publicacao,
                        total_curtidas: totalAnterior
                    };
                })
            );

            setErroCurtida(
                "Não foi possível registrar a curtida. Tente novamente."
            );

        } finally {
            curtidasPendentes.current.delete(publicacao_id);
        }
    }

    function abrirModalApagar(publicacao) {
        setPublicacaoSelecionada(publicacao);
    }

    function fecharModalApagar() {
        setPublicacaoSelecionada(null);
    }

    function abrirModalCriarComunidade() {
        setPainelAberto(null);
        setModalCriarComunidadeAberto(true);
    }

    function fecharModalCriarComunidade() {
        setModalCriarComunidadeAberto(false);
    }

    return (
        <>
            <div className="conteudo-principal">

                <div
                    className={`painel-lateral painel-comunidades ${
                        painelAberto === "comunidades"
                            ? "painel-aberto"
                            : ""
                    }`}
                >
                    <div className="cabecalho-painel-mobile">
                        <span>Comunidades</span>

                        <button
                            type="button"
                            onClick={() => setPainelAberto(null)}
                            aria-label="Fechar comunidades"
                        >
                            ✕
                        </button>
                    </div>

                    <ComunidadesRecomendadas />
                </div>

                {painelAberto && (
                    <button
                        type="button"
                        className="fundo-paineis-mobile"
                        onClick={() => setPainelAberto(null)}
                        aria-label="Fechar painel"
                    />
                )}

                <main className="conteudo-central">

                    <div className="abas-feed">

                        <button
                            type="button"
                            className={
                                abaAtiva === "descobrir"
                                    ? "aba-feed ativa"
                                    : "aba-feed"
                            }
                            onClick={() => setAbaAtiva("descobrir")}
                        >
                            Descobrir
                        </button>

                        <button
                            type="button"
                            className={
                                abaAtiva === "seguindo"
                                    ? "aba-feed ativa"
                                    : "aba-feed"
                            }
                            onClick={() => setAbaAtiva("seguindo")}
                        >
                            Seguindo
                        </button>

                    </div>

                    {erroCurtida && (
                        <p className="mensagem-feed">
                            {erroCurtida}
                        </p>
                    )}

                    {carregando && (
                        <p className="mensagem-feed">
                            Carregando publicações...
                        </p>
                    )}

                    {!carregando && erro && (
                        <div className="mensagem-feed">

                            <p>{erro}</p>

                            <button
                                type="button"
                                onClick={buscarPublicacoes}
                            >
                                Tentar novamente
                            </button>

                        </div>
                    )}

                    {!carregando &&
                        !erro &&
                        abaAtiva === "seguindo" &&
                        !segueComunidades && (

                            <div className="feed-vazio">

                                <h2>
                                    Seu feed está esperando por você{" "}
                                    <PiMusicNotesFill />
                                </h2>

                                <p>
                                    Você ainda não segue nenhuma comunidade.
                                </p>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setAbaAtiva("descobrir")
                                    }
                                >
                                    Explorar publicações
                                </button>

                            </div>
                        )}

                    {!carregando &&
                        !erro &&
                        abaAtiva === "seguindo" &&
                        segueComunidades &&
                        publicacoes.length === 0 && (

                            <div className="feed-vazio">

                                <h2>
                                    Nenhuma publicação por enquanto{" "}
                                    <ImHeadphones />
                                </h2>

                            </div>
                        )}

                    {!carregando &&
                        !erro &&
                        abaAtiva === "descobrir" &&
                        publicacoes.length === 0 && (

                            <p className="mensagem-feed">
                                Nenhuma publicação encontrada.
                            </p>
                        )}

                    {!carregando && !erro && (

                        <div className="feed">

                            {publicacoes.map((publicacao) => (

                                <Publicacao
                                    key={publicacao.id}
                                    publicacao={publicacao}
                                    curtido={
                                        Boolean(curtidas[publicacao.id])
                                    }
                                    onCurtir={handleCurtir}
                                    onExcluir={abrirModalApagar}
                                />

                            ))}

                        </div>
                    )}

                </main>

                <div
                    className={`painel-lateral painel-perfil ${
                        painelAberto === "perfil"
                            ? "painel-aberto"
                            : ""
                    }`}
                >
                    <div className="cabecalho-painel-mobile">
                        <span>Meu perfil</span>

                        <button
                            type="button"
                            onClick={() => setPainelAberto(null)}
                            aria-label="Fechar perfil"
                        >
                            ✕
                        </button>
                    </div>

                    <PerfilComponente />
                </div>

                <nav className="navbar-mobile">

                    <button
                        type="button"
                        className="botao-navbar-mobile botao-icone-navbar"
                        onClick={() =>
                            setPainelAberto(
                                painelAberto === "comunidades"
                                    ? null
                                    : "comunidades"
                            )
                        }
                        aria-label="Abrir comunidades"
                        title="Comunidades"
                    >
                        <FaUserGroup />
                    </button>

                    <button
                        type="button"
                        className="botao-navbar-mobile botao-icone-navbar"
                        onClick={abrirModalCriarComunidade}
                        aria-label="Criar comunidade"
                        title="Criar comunidade"
                    >
                        <IoAdd />
                    </button>

                    <button
                        type="button"
                        className="botao-navbar-mobile botao-perfil-navbar"
                        onClick={() =>
                            setPainelAberto(
                                painelAberto === "perfil"
                                    ? null
                                    : "perfil"
                            )
                        }
                        aria-label="Abrir meu perfil"
                        title="Meu perfil"
                    >
                        <img
                            src={fotoPerfil}
                            alt="Minha foto de perfil"
                            onError={(evento) => {
                                evento.currentTarget.src =
                                    "/avatar-padrao.png";
                            }}
                        />
                    </button>

                </nav>

            </div>

            <CriarComunidadeModal
                isOpen={modalCriarComunidadeAberto}
                onClose={fecharModalCriarComunidade}
            />

            {publicacaoSelecionada && (

                <ModalApagarPublicacao
                    publicacao={publicacaoSelecionada}
                    onClose={fecharModalApagar}
                    onPublicacaoApagada={buscarPublicacoes}
                />

            )}

        </>
    );
}

export default Home;
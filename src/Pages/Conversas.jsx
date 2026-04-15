import React, { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Badge,
  Input,
  Button,
  Typography,
  Divider,
  theme,
  message,
  Spin,
  Select,
  Space,
  Upload,
  Popconfirm,
  Grid,
  Tag,
} from "antd";
import { SendOutlined, PaperClipOutlined, PlusOutlined, CloseOutlined, DeleteOutlined } from "@ant-design/icons";
import { conversationApi, messageApi, usersApi, profileApi, certificateApi } from "../utils/api";
import { useAuth } from "../utils/auth-context";

const { Search } = Input;
const { Text } = Typography;

// ---------- Helpers (fora do componente) ----------
const stripPem = pem => pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
const b64ToUint8 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const b64ToArrayBuffer = b64 => b64ToUint8(b64).buffer;
const arrayBufferToBase64 = buf => {
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};
const pemToArrayBuffer = pem => b64ToArrayBuffer(stripPem(pem || ""));
const hexFromBuffer = buf => Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, "0")).join("");
const concatBuffers = (a, b) => {
  const out = new Uint8Array(a.byteLength + b.byteLength);
  out.set(new Uint8Array(a), 0);
  out.set(new Uint8Array(b), a.byteLength);
  return out.buffer;
};
const dataUrlToUint8 = dataUrl => {
  const [, base64] = (dataUrl || "").split(",");
  return b64ToUint8(base64 || "");
};
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const importRsaPublicEncrypt = async pem =>
  crypto.subtle.importKey("spki", pemToArrayBuffer(pem), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
const importRsaPublicVerify = async pem =>
  crypto.subtle.importKey(
    "spki",
    pemToArrayBuffer(pem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
const importRsaPrivateDecrypt = async pem =>
  crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(pem),
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["decrypt"]
  );
const importRsaPrivateSign = async pem =>
  crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(pem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

const encryptForRecipient = async (plainBytes, recipientPubPem, senderPrivPem) => {
  const aesKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plainBytes);
  const rawAes = await crypto.subtle.exportKey("raw", aesKey);
  const rsaPub = await importRsaPublicEncrypt(recipientPubPem);
  const wrapped = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, rsaPub, rawAes);
  const hashBuf = await crypto.subtle.digest("SHA-256", plainBytes);
  const rsaPriv = await importRsaPrivateSign(senderPrivPem);
  const signature = await crypto.subtle.sign({ name: "RSASSA-PKCS1-v1_5" }, rsaPriv, hashBuf);

  return {
    encrypted_content: arrayBufferToBase64(concatBuffers(iv.buffer, cipherBuf)),
    encrypted_session_key: arrayBufferToBase64(wrapped),
    digital_signature: arrayBufferToBase64(signature),
    message_hash: hexFromBuffer(hashBuf),
    hash_algorithm: "sha256",
  };
};

const decryptFromSender = async (msg, myPrivPem, senderPubPem) => {
  const priv = await importRsaPrivateDecrypt(myPrivPem);
  const wrapped = b64ToArrayBuffer(msg.encrypted_session_key || "");
  const rawAes = await crypto.subtle.decrypt({ name: "RSA-OAEP" }, priv, wrapped);
  const aesKey = await crypto.subtle.importKey("raw", rawAes, { name: "AES-GCM" }, false, ["decrypt"]);

  const encBuf = b64ToArrayBuffer(msg.encrypted_content || "");
  const encBytes = new Uint8Array(encBuf);
  const iv = encBytes.slice(0, 12);
  const cipher = encBytes.slice(12);

  const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, cipher);
  const hashBuf = await crypto.subtle.digest("SHA-256", plainBuf);
  const verifier = await importRsaPublicVerify(senderPubPem);
  const sigOk = await crypto.subtle.verify(
    { name: "RSASSA-PKCS1-v1_5" },
    verifier,
    b64ToUint8(msg.digital_signature || ""),
    hashBuf
  );
  const hashHex = hexFromBuffer(hashBuf);
  return { plainBuf, sigOk, hashOk: hashHex === (msg.message_hash || "").toLowerCase(), hashHex };
};

// ---------- Componente principal ----------
const Conversas = () => {
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messagesByConv, setMessagesByConv] = useState({});
  const [newMessage, setNewMessage] = useState("");
  const [attachment, setAttachment] = useState(null); // { name, size, type, content }
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [deletingConv, setDeletingConv] = useState(false);
  const [myKeys, setMyKeys] = useState(null);
  const [publicKeyCache, setPublicKeyCache] = useState({});
  const [certStatusCache, setCertStatusCache] = useState({});
  const plainCache = useRef({});

  const {
    token: {
      colorBgContainer,
      borderRadiusLG,
      colorPrimary,
      boxShadowSecondary,
      colorFillTertiary,
      colorPrimaryBg,
      colorBorderSecondary,
      colorText,
      colorTextSecondary,
    },
  } = theme.useToken();
  const { user } = useAuth();
  const myId = user?.id;
  const myUsername = user?.username;
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const dynamicHeight = isMobile ? "auto" : "calc(100vh - 220px)";
  const messagesRef = useRef(null);
  const POLL_INTERVAL_MS = 4000;

  const conversationTitle = conv => {
    if (!conv) return "Selecione uma conversa";
    const others = (conv.participants || []).filter(p => (p.id ? p.id !== myId : p.username !== myUsername));
    const primaryOther = others[0]?.username || others[0]?.name || others[0];
    const title = conv.group_name || conv.title || primaryOther;
    return title || "Conversa";
  };

  const isMine = (msg, conv) => {
    const senderId = msg.sender_id ?? msg.senderId;
    const currentId = conv?.current_user_id;
    if (senderId != null && myId != null) return senderId === myId;
    if (senderId != null && currentId != null) return senderId === currentId;
    const senderName = msg.sender_name || msg.sender;
    if (senderName && myUsername) return senderName === myUsername || senderName === "Você";
    return false;
  };

  const ensurePublicKey = async userId => {
    if (!userId) return null;
    if (publicKeyCache[userId]) return publicKeyCache[userId];
    const data = await usersApi.publicKey(userId);
    setPublicKeyCache(prev => ({ ...prev, [userId]: data }));
    return data;
  };

  const ensureCertificateStatus = async (userId, { force = false } = {}) => {
    if (!userId) return { valid: false, reason: "missing_user" };
    if (!force && certStatusCache[userId]) return certStatusCache[userId];
    try {
      const data = await certificateApi.verify(userId);
      setCertStatusCache(prev => ({ ...prev, [userId]: data }));
      return data;
    } catch {
      const fallback = { valid: false, reason: "verify_error" };
      setCertStatusCache(prev => ({ ...prev, [userId]: fallback }));
      return fallback;
    }
  };

  const loadConversations = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await conversationApi.list();
      const data = Array.isArray(res) ? res : res?.results || [];
      setConversations(data);
      if (data.length > 0) {
        setActiveConv(prev => {
          if (prev && data.some(c => c.id === prev.id)) return prev;
          return data[0];
        });
      } else {
        setActiveConv(null);
      }
      return data;
    } catch {
      if (!silent) message.error("Falha ao carregar conversas. Verifique login/backend.");
      return [];
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadMessages = async (conv, { silent = false } = {}) => {
    if (!conv) return;
    try {
      const res = await conversationApi.messages(conv.id);
      const msgs = Array.isArray(res) ? res : res?.results || [];
      const senderIds = [...new Set(msgs.map(m => m.sender_id || m.senderId).filter(Boolean))];
      await Promise.all(senderIds.map(ensurePublicKey));
      await Promise.all(senderIds.map(ensureCertificateStatus));
      const normalized = await Promise.all(
        msgs.map(async m => {
          const certState = certStatusCache[m.sender_id] || (await ensureCertificateStatus(m.sender_id));
          const base = {
            id: m.id,
            sender: m.sender_name || m.sender,
            encrypted_content: m.encrypted_content,
            encrypted_session_key: m.encrypted_session_key,
            digital_signature: m.digital_signature,
            message_hash: m.message_hash,
            hash_algorithm: m.hash_algorithm,
            message_type: m.message_type,
            mime_type: m.mime_type,
            file_name: m.file_name,
            file_size: m.file_size,
            time: new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            isMe: isMine(m, conv),
            sender_id: m.sender_id,
            cert_valid: !!certState?.valid,
            cert_reason: certState?.reason || "unknown",
          };
          const cachedPlain = plainCache.current[m.id] || plainCache.current[m.message_hash];
          if (base.isMe && cachedPlain) {
            return {
              ...base,
              text: cachedPlain.text,
              fileUrl: cachedPlain.fileUrl,
              decrypted: true,
              verified: true,
            };
          }
          if (base.isMe && !m.encrypted_session_key) {
            return { ...base, text: m.encrypted_content || "[enviado (cifrado)]", decrypted: false, verified: false };
          }
          try {
            if (!myKeys?.rsa_private_key || !m.encrypted_session_key) return { ...base, text: m.encrypted_content };
            const senderPk = publicKeyCache[m.sender_id] || (await ensurePublicKey(m.sender_id));
            if (!senderPk?.public_key_rsa) return { ...base, text: m.encrypted_content };
            const dec = await decryptFromSender(m, myKeys.rsa_private_key, senderPk.public_key_rsa);
            const isFile = m.message_type === "file" || m.mime_type;
            if (isFile) {
              const blob = new Blob([dec.plainBuf], { type: m.mime_type || "application/octet-stream" });
              const url = URL.createObjectURL(blob);
              let textPreview = null;
              if ((m.mime_type || "").startsWith("text/")) {
                try {
                  textPreview = textDecoder.decode(dec.plainBuf);
                } catch {
                  textPreview = null;
                }
              }
              return {
                ...base,
                text: m.file_name || "",
                fileUrl: url,
                decrypted_text_preview: textPreview,
                decrypted: true,
                verified: dec.sigOk && dec.hashOk,
                signature_ok: dec.sigOk,
                integrity_ok: dec.hashOk,
                hash_local: dec.hashHex,
              };
            }
            const plain = textDecoder.decode(dec.plainBuf);
            return {
              ...base,
              text: plain,
              decrypted: true,
              verified: dec.sigOk && dec.hashOk,
              signature_ok: dec.sigOk,
              integrity_ok: dec.hashOk,
              hash_local: dec.hashHex,
            };
          } catch {
            return {
              ...base,
              text: "[não foi possível decifrar]",
              decrypted: false,
              verified: false,
            };
          }
        })
      );
      setMessagesByConv(prev => ({ ...prev, [conv.id]: normalized }));
    } catch {
      if (!silent) message.error("Não foi possível carregar mensagens.");
    }
  };

  useEffect(() => {
    loadConversations();
    usersApi
      .list()
      .then(res => {
        const list = Array.isArray(res) ? res : res?.results || [];
        setUsers(list);
      })
      .catch(() => message.error("Não foi possível listar usuários."));
  }, []);

  useEffect(() => {
    loadMessages(activeConv);
  }, [activeConv?.id, myKeys]);

  useEffect(() => {
    profileApi
      .keys()
      .then(setMyKeys)
      .catch(() => message.error("Não foi possível obter suas chaves (RSA/DH)."));
  }, []);

  useEffect(() => {
    if (!myId) return;
    ensureCertificateStatus(myId);
  }, [myId]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadConversations(true);
      if (activeConv?.id) loadMessages(activeConv, { silent: true });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [activeConv?.id, myKeys]);

  useEffect(() => {
    if (!activeConv?.id || !messagesRef.current) return;
    messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [activeConv?.id, messagesByConv[activeConv?.id]?.length]);

  const handleCreateConversation = async () => {
    if (!selectedUser) {
      message.info("Selecione um usuário");
      return;
    }
    setCreating(true);
    try {
      const created = await conversationApi.create([selectedUser]);
      message.success("Conversa criada");
      const nextConversations = await loadConversations(true);
      const createdId = created?.id || created?.conversation?.id;
      const nextActive =
        nextConversations.find(conv => conv.id === createdId) ||
        nextConversations.find(conv =>
          (conv.participants || []).some(participant => participant.id === selectedUser)
        );
      if (nextActive) {
        setActiveConv(nextActive);
        await loadMessages(nextActive, { silent: true });
      }
      setSelectedUser(null);
    } catch {
      message.error("Falha ao criar conversa");
    } finally {
      setCreating(false);
    }
  };

  const handleSendMessageSecure = async () => {
    if (!newMessage.trim() && !attachment) return;
    if (!activeConv) return;
    if (!myKeys?.rsa_private_key) {
      message.error("Suas chaves não estão carregadas. Refaça login.");
      return;
    }
    const other =
      (activeConv.participants || []).find(p => p.id && p.id !== myId) ||
      users.find(u => u.id !== myId);
    if (!other?.id) {
      message.error("Não foi possível identificar o destinatário.");
      return;
    }
    try {
      const recipientCert = await ensureCertificateStatus(other.id, { force: true });
      if (!recipientCert.valid) {
        message.error(`Certificado do destinatario invalido: ${recipientCert.reason || "unknown"}`);
        return;
      }

      const recipientKeys = await ensurePublicKey(other.id);
      if (!recipientKeys?.public_key_rsa) throw new Error("Sem chave pública do destinatário");

      const plainBytes = attachment ? dataUrlToUint8(attachment.content) : textEncoder.encode(newMessage);
      const cryptoPayload = await encryptForRecipient(plainBytes, recipientKeys.public_key_rsa, myKeys.rsa_private_key);

      const payload = {
        conversation_id: activeConv.id,
        ...cryptoPayload,
        message_type: attachment ? "file" : "text",
        file_name: attachment?.name || "",
        file_size: attachment?.size || null,
        mime_type: attachment?.type || "text/plain",
      };

      const res = await messageApi.sendEncrypted(payload);
      const cachedPlain = {
        text: attachment ? attachment.name : newMessage,
        fileUrl: attachment?.content,
      };
      const nextId = res.message_id || res.id || Date.now().toString();
      plainCache.current[nextId] = cachedPlain;
      plainCache.current[cryptoPayload.message_hash] = cachedPlain;
      setNewMessage("");
      setAttachment(null);
      await Promise.all([loadConversations(true), loadMessages(activeConv, { silent: true })]);
    } catch (err) {
      console.error(err);
      const backendError = err?.data?.error || err?.message || "";
      const backendReason = err?.data?.reason ? ` (${err.data.reason})` : "";
      message.error(backendError ? `${backendError}${backendReason}` : "Falha ao cifrar/enviar mensagem.");
    }
  };

  const handleFileSelect = file => {
    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        name: file.name,
        size: file.size,
        type: file.type,
        content: reader.result,
      });
    };
    reader.readAsDataURL(file);
    return false;
  };

  const renderMessageBody = msg => {
    const isFile = msg.message_type === "file" || msg.mime_type;
    const isImage = isFile && (msg.mime_type || "").startsWith("image/");
    const downloadHref = () => {
      if (msg.fileUrl) return msg.fileUrl;
      if (msg.encrypted_content?.startsWith("data:")) return msg.encrypted_content;
      const mime = msg.mime_type || "application/octet-stream";
      const data = msg.encrypted_content || msg.text || "";
      try {
        const blob = new Blob([data], { type: mime });
        return URL.createObjectURL(blob);
      } catch {
        return `data:${mime};base64,${btoa(data)}`;
      }
    };

    if (!isFile)
      return (
        <div style={{ fontSize: 14, lineHeight: 1.5 }}>
          {msg.text || "[conteúdo criptografado]"}
          {msg.decrypted === false && (
            <span style={{ marginLeft: 8, color: "#faad14", fontSize: 12 }}>(não decifrado)</span>
          )}
        </div>
      );

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {(msg.file_name || msg.text) && (
          <Text strong style={{ color: msg.isMe ? "white" : "#1f1f1f" }}>
            {msg.file_name || msg.text}
          </Text>
        )}
        {isImage && downloadHref() && (
          <a href={downloadHref()} target="_blank" rel="noreferrer">
            <img
              src={downloadHref()}
              alt={msg.file_name || "imagem"}
              style={{ maxWidth: isMobile ? "100%" : 280, borderRadius: 12, border: "1px solid rgba(0,0,0,0.06)" }}
            />
          </a>
        )}
        {msg.decrypted_text_preview && (
          <div
            style={{
              background: "rgba(0,0,0,0.03)",
              padding: "8px 10px",
              borderRadius: 8,
              fontSize: 13,
              whiteSpace: "pre-wrap",
              color: msg.isMe ? "rgba(255,255,255,0.9)" : "#1f1f1f",
            }}
          >
            {msg.decrypted_text_preview}
          </div>
        )}
        <a
          href={downloadHref()}
          target="_blank"
          rel="noreferrer"
          style={{ fontSize: 12, color: msg.isMe ? "#dbeafe" : "#1d4ed8" }}
        >
          Abrir / baixar
        </a>
      </div>
    );
  };

  return (
    <div
      className="conversation-layout"
      style={{ display: "flex", gap: isMobile ? 12 : 20, flexWrap: isMobile ? "wrap" : "nowrap", alignItems: "stretch" }}
    >
      <div
        className="conversation-sidebar"
        style={{
          width: isMobile ? "100%" : 320,
          background: colorBgContainer,
          borderRadius: borderRadiusLG,
          padding: isMobile ? 12 : 16,
          height: dynamicHeight,
          overflowY: "auto",
          border: "1px solid #edf0f5",
          boxShadow: boxShadowSecondary,
          minWidth: isMobile ? "100%" : 260,
        }}
      >
        <Search placeholder="Buscar conversas" allowClear style={{ marginBottom: 16 }} />
        {isMobile ? (
          <Space direction="vertical" size={8} style={{ width: "100%", marginBottom: 12 }}>
            <Select
              style={{ width: "100%" }}
              placeholder="Selecionar usuário"
              options={users.filter(u => u.id !== myId).map(u => ({ value: u.id, label: u.username }))}
              onChange={setSelectedUser}
              value={selectedUser}
            />
            <Button icon={<PlusOutlined />} loading={creating} onClick={handleCreateConversation} type="primary" block>
              Nova
            </Button>
          </Space>
        ) : (
          <Space.Compact style={{ width: "100%", marginBottom: 12 }}>
            <Select
              style={{ flex: 1 }}
              placeholder="Selecionar usuário"
              options={users.filter(u => u.id !== myId).map(u => ({ value: u.id, label: u.username }))}
              onChange={setSelectedUser}
              value={selectedUser}
            />
            <Button icon={<PlusOutlined />} loading={creating} onClick={handleCreateConversation} type="primary">
              Nova
            </Button>
          </Space.Compact>
        )}
        {loading && <Spin />}
        {!loading &&
          conversations.map(conv => (
            <div
              key={conv.id}
              style={{
                display: "flex",
                alignItems: "center",
                padding: 12,
                borderRadius: 12,
                cursor: "pointer",
                marginBottom: 10,
                backgroundColor: conv.id === activeConv?.id ? colorPrimaryBg : colorFillTertiary,
                border: `1px solid ${colorBorderSecondary}`,
                transition: "all 0.2s ease",
              }}
              onClick={() => setActiveConv(conv)}
            >
              <Badge dot={false} offset={[-5, 6]}>
                <Avatar src={conv.avatar || `https://api.dicebear.com/7.x/miniavs/svg?seed=${conv.id}`} size="large" />
              </Badge>
              <div style={{ marginLeft: 12, flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Text strong style={{ color: colorText }}>{conversationTitle(conv)}</Text>
                  <Text type="secondary" style={{ fontSize: 12, color: colorTextSecondary }}>
                    {conv.updated_at ? new Date(conv.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                  </Text>
                </div>
                <Text type="secondary" style={{ fontSize: 13, color: colorTextSecondary }}>
                  {conv.last_message?.message_type || conv.conversation_type}
                </Text>
              </div>
            </div>
          ))}
      </div>

      <div
        className="conversation-main"
        style={{
          flex: 1,
          background: colorBgContainer,
          borderRadius: borderRadiusLG,
          padding: isMobile ? 16 : 24,
          height: dynamicHeight,
          display: "flex",
          flexDirection: "column",
          border: "1px solid #edf0f5",
          boxShadow: boxShadowSecondary,
          minWidth: isMobile ? "100%" : 300,
        }}
      >
        <div style={{ marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Text strong>{conversationTitle(activeConv)}</Text>
          <Space size={10}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Última atividade: {activeConv?.updated_at ? new Date(activeConv.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
            </Text>
            <Popconfirm
              title="Eliminar conversa?"
              description="Esta ação remove a conversa e suas mensagens."
              okText="Eliminar"
              cancelText="Cancelar"
              okButtonProps={{ danger: true }}
              onConfirm={async () => {
                if (!activeConv) return;
                setDeletingConv(true);
                try {
                  await conversationApi.remove(activeConv.id);
                  setMessagesByConv(prev => {
                    const next = { ...prev };
                    delete next[activeConv.id];
                    return next;
                  });
                  const nextConversations = await loadConversations(true);
                  setActiveConv(nextConversations[0] || null);
                  message.success("Conversa eliminada");
                } catch {
                  message.error("Falha ao eliminar conversa");
                } finally {
                  setDeletingConv(false);
                }
              }}
              disabled={!activeConv}
            >
              <Button icon={<DeleteOutlined />} danger size="small" loading={deletingConv} disabled={!activeConv}>
                Apagar conversa
              </Button>
            </Popconfirm>
          </Space>
        </div>

        <div
          style={{ flex: 1, overflowY: "auto", marginBottom: 16, paddingRight: isMobile ? 0 : 4 }}
          ref={messagesRef}
        >
          {!activeConv && (
            <div style={{ padding: "24px 0" }}>
              <Text type="secondary">Selecione ou crie uma conversa para carregar mensagens do backend.</Text>
            </div>
          )}
          {activeConv && (messagesByConv[activeConv?.id] || []).length === 0 && (
            <div style={{ padding: "24px 0" }}>
              <Text type="secondary">Esta conversa ainda não tem mensagens retornadas pelo backend.</Text>
            </div>
          )}
          {(messagesByConv[activeConv?.id] || []).map(msg => (
            <div
              key={msg.id}
              style={{
                display: "flex",
                justifyContent: msg.isMe ? "flex-end" : "flex-start",
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  maxWidth: isMobile ? "88%" : "72%",
                  backgroundColor: msg.isMe ? colorPrimary : "#f5f6fa",
                  color: msg.isMe ? "white" : "#1f1f1f",
                  padding: "10px 14px",
                  borderRadius: 18,
                  borderBottomRightRadius: msg.isMe ? 6 : 18,
                  borderBottomLeftRadius: msg.isMe ? 18 : 6,
                  boxShadow: "0 6px 14px rgba(0,0,0,0.06)",
                }}
              >
                {!msg.isMe && (
                  <Text style={{ fontSize: 12, marginBottom: 4, color: "#5f6a86", display: "block" }}>
                    {msg.sender}
                  </Text>
                )}
                {renderMessageBody(msg)}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      display: "block",
                      textAlign: "right",
                      color: msg.isMe ? "rgba(255,255,255,0.75)" : "#8c8c8c",
                    }}
                  >
                    {msg.time}
                  </Text>
                  <Space size={6}>
                    {msg.decrypted && (
                      <Tag color={msg.verified ? "green" : "red"} style={{ borderRadius: 12 }}>
                        {msg.verified ? "ass/integra ok" : "falha verif."}
                      </Tag>
                    )}
                    {msg.cert_valid !== undefined && (
                      <Tag color={msg.cert_valid ? "blue" : "orange"} style={{ borderRadius: 12 }}>
                        {msg.cert_valid ? "cert ok" : `cert ${msg.cert_reason || "invalido"}`}
                      </Tag>
                    )}
                  </Space>
                </div>
                {(msg.encrypted_content || msg.message_hash || msg.digital_signature) && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 8,
                      borderTop: msg.isMe ? "1px solid rgba(255,255,255,0.2)" : "1px solid rgba(0,0,0,0.08)",
                      display: "grid",
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 11, color: msg.isMe ? "rgba(255,255,255,0.8)" : "#5f6a86" }}>
                      Cifrada: {(msg.encrypted_content || "").slice(0, 36)}...
                    </Text>
                    <Text style={{ fontSize: 11, color: msg.isMe ? "rgba(255,255,255,0.8)" : "#5f6a86" }}>
                      Hash: {(msg.message_hash || "").slice(0, 36)}...
                    </Text>
                    <Text style={{ fontSize: 11, color: msg.isMe ? "rgba(255,255,255,0.8)" : "#5f6a86" }}>
                      Assinatura: {(msg.digital_signature || "").slice(0, 36)}...
                    </Text>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <Divider style={{ margin: "0 0 12px" }} />

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap" }}>
          <Upload beforeUpload={handleFileSelect} showUploadList={false}>
            <Button icon={<PaperClipOutlined />} type="text" aria-label="Anexar arquivo" />
          </Upload>
          {attachment && (
            <Space size={6} style={{ background: "#f5f6fa", padding: "6px 10px", borderRadius: 10 }}>
              <Text>{attachment.name}</Text>
              <Button
                size="small"
                icon={<CloseOutlined />}
                type="text"
                onClick={() => setAttachment(null)}
                aria-label="Remover anexo"
              />
            </Space>
          )}
          <Input
            placeholder="Digite sua mensagem..."
            size="large"
            allowClear
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            onPressEnter={handleSendMessageSecure}
            style={{ flex: 1, minWidth: isMobile ? "100%" : 160 }}
          />
          <Button
            type="primary"
            size="large"
            icon={<SendOutlined />}
            onClick={handleSendMessageSecure}
            style={{ width: isMobile ? "100%" : "auto" }}
          >
            Enviar
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Conversas;


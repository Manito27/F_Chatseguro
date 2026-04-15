import React, { useState } from 'react';
import { Button, Card, Space, Typography, Input, Divider, Tag, Alert } from 'antd';
import { SafetyCertificateOutlined, FileDoneOutlined, KeyOutlined } from '@ant-design/icons';
import { computeHashes, generateRSA1024, signWithRSA, helpers } from '../utils/cryptoLab';

const { Text, Title } = Typography;

const importPublicKey = async base64 =>
  crypto.subtle.importKey(
    'spki',
    Uint8Array.from(atob(base64), c => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    true,
    ['verify']
  );

const Assinaturas = () => {
  const [mensagem, setMensagem] = useState('Mensagem autenticada pelo aluno.');
  const [rsa, setRsa] = useState(null);
  const [assinatura, setAssinatura] = useState(null);
  const [hashes, setHashes] = useState(null);
  const [verificacao, setVerificacao] = useState(null);
  const [busy, setBusy] = useState(false);

  const gerarPar = async () => {
    setBusy(true);
    const res = await generateRSA1024();
    setRsa(res);
    setAssinatura(null);
    setVerificacao(null);
    setBusy(false);
  };

  const assinar = async () => {
    if (!rsa?.privateKeyBase64) {
      setVerificacao({ ok: false, msg: 'Gere o par RSA primeiro.' });
      return;
    }
    setBusy(true);
    const sig = await signWithRSA(rsa.privateKeyBase64, mensagem);
    setAssinatura(sig);
    setBusy(false);
  };

  const verificar = async () => {
    if (!assinatura || !rsa?.publicKeyBase64) return;
    setBusy(true);
    const pubKey = await importPublicKey(rsa.publicKeyBase64);
    const ok = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      pubKey,
      Uint8Array.from(atob(assinatura), c => c.charCodeAt(0)),
      new TextEncoder().encode(mensagem)
    );
    setVerificacao({ ok, msg: ok ? 'Assinatura válida e integridade preservada.' : 'Falha de verificação.' });
    setBusy(false);
  };

  const calcularHashes = async () => {
    setBusy(true);
    const res = await computeHashes(mensagem);
    setHashes(res);
    setBusy(false);
  };

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>
        Assinaturas Digitais & Integridade
      </Title>
      <Text type="secondary">
        Usa RSA-1024 para assinatura digital e SHA-256 / SHA-512 / SHA3-512 para verificar integridade das mensagens.
      </Text>

      <Divider />
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Input.TextArea
          rows={3}
          value={mensagem}
          onChange={e => setMensagem(e.target.value)}
          placeholder="Mensagem a assinar"
        />

        <Space wrap>
          <Button icon={<KeyOutlined />} type="primary" onClick={gerarPar} loading={busy}>
            Gerar RSA 1024
          </Button>
          <Button icon={<SafetyCertificateOutlined />} onClick={assinar} loading={busy} disabled={!rsa}>
            Assinar
          </Button>
          <Button icon={<FileDoneOutlined />} onClick={verificar} loading={busy} disabled={!assinatura}>
            Verificar
          </Button>
          <Button onClick={calcularHashes} loading={busy}>
            Calcular Hashes
          </Button>
        </Space>

        {rsa && (
          <Card size="small" title="Chave Pública">
            <Text code>{rsa.publicKeyBase64.slice(0, 80)}...</Text>
          </Card>
        )}

        {assinatura && (
          <Card
            size="small"
            title="Assinatura Digital"
            extra={<Tag color="green">RSASSA-PKCS1-v1_5</Tag>}
          >
            <Text code>{assinatura.slice(0, 96)}...</Text>
          </Card>
        )}

        {verificacao && (
          <Alert
            type={verificacao.ok ? 'success' : 'error'}
            showIcon
            message={verificacao.msg}
          />
        )}

        {hashes && (
          <Card size="small" title="Hashes da Mensagem">
            <Space direction="vertical" size={6}>
              <Text code>SHA-256: {hashes.sha256.slice(0, 48)}...</Text>
              <Text code>SHA-512: {hashes.sha512.slice(0, 48)}...</Text>
              <Text code>SHA3-512: {hashes.sha3_512.slice(0, 48)}...</Text>
            </Space>
          </Card>
        )}
      </Space>
    </Card>
  );
};

export default Assinaturas;

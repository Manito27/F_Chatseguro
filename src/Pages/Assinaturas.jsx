import React, { useEffect, useState } from 'react';
import { Button, Card, Space, Typography, Input, Divider, Tag, Alert, Descriptions, message } from 'antd';
import { SafetyCertificateOutlined, FileDoneOutlined, ReloadOutlined } from '@ant-design/icons';
import { profileApi, labApi, certificateApi } from '../utils/api';

const { Text, Title } = Typography;

const previewValue = (value, length = 96) => {
  if (!value) return '-';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > length ? `${text.slice(0, length)}...` : text;
};

const parseMaybeJson = value => {
  if (!value || typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const normalizeCertificate = value => {
  const parsed = parseMaybeJson(value);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return {
      payload: parsed.certificate || parsed,
      signature: parsed.signature || '',
    };
  }
  return { payload: parsed || '', signature: '' };
};

const Assinaturas = () => {
  const [mensagem, setMensagem] = useState('Mensagem autenticada pelo backend.');
  const [identity, setIdentity] = useState(null);
  const [verification, setVerification] = useState(null);
  const [hashes, setHashes] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadBackendData = async ({ showToast = true } = {}) => {
    setBusy(true);
    try {
      const [profile, keys] = await Promise.all([profileApi.me(), profileApi.keys()]);
      const user = profile?.user || {};
      const certData = normalizeCertificate(profile?.certificate || keys?.certificate || '');

      setIdentity({
        user,
        publicKey: keys?.public_key_rsa || profile?.public_key_rsa || '',
        dhPublicKey: keys?.dh_public_key || profile?.dh_public_key || '',
        certificate: certData.payload,
        certificateSignature: certData.signature,
      });

      if (user?.id) {
        const verifyRes = await certificateApi.verify(user.id);
        setVerification({
          ok: !!verifyRes.valid,
          reason: verifyRes.reason || 'unknown',
          issuer: verifyRes.issuer || '-',
          subject: verifyRes.subject || '-',
        });
      } else {
        setVerification(null);
      }

      if (showToast) {
        message.success('Dados de assinatura carregados do backend');
      }
    } catch {
      message.error('Nao foi possivel carregar dados de assinatura do backend');
    } finally {
      setBusy(false);
    }
  };

  const calcularHashes = async () => {
    if (!mensagem.trim()) {
      message.info('Escreva uma mensagem para calcular os hashes.');
      return;
    }

    setBusy(true);
    try {
      const [sha256, sha512, sha3] = await Promise.all([
        labApi.hash(mensagem, 'sha256'),
        labApi.hash(mensagem, 'sha512'),
        labApi.hash(mensagem, 'sha3_512'),
      ]);
      setHashes({
        sha256: sha256.hash,
        sha512: sha512.hash,
        sha3_512: sha3.hash,
      });
      message.success('Hashes calculados pela API');
    } catch {
      message.error('Nao foi possivel calcular hashes pelo backend');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadBackendData({ showToast: false });
  }, []);

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>
        Assinaturas Digitais & Integridade
      </Title>
      <Text type="secondary">
        Esta tela passa a consumir a identidade criptografica e os hashes fornecidos pelo backend.
      </Text>

      <Divider />
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Input.TextArea
          rows={3}
          value={mensagem}
          onChange={e => setMensagem(e.target.value)}
          placeholder="Mensagem para validar integridade"
        />

        <Space wrap>
          <Button icon={<ReloadOutlined />} type="primary" onClick={() => loadBackendData()} loading={busy}>
            Recarregar dados
          </Button>
          <Button icon={<SafetyCertificateOutlined />} onClick={() => loadBackendData()} loading={busy}>
            Verificar certificado
          </Button>
          <Button icon={<FileDoneOutlined />} onClick={calcularHashes} loading={busy}>
            Calcular hashes
          </Button>
        </Space>

        {identity && (
          <Card size="small" title="Identidade criptografica do backend" extra={<Tag color="blue">API</Tag>}>
            <Descriptions size="small" column={1} bordered>
              <Descriptions.Item label="Usuario">{identity.user?.username || '-'}</Descriptions.Item>
              <Descriptions.Item label="E-mail">{identity.user?.email || '-'}</Descriptions.Item>
              <Descriptions.Item label="RSA publica">
                <Text code>{previewValue(identity.publicKey)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="DH publica">
                <Text code>{previewValue(identity.dhPublicKey)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Certificado">
                <Text code>{previewValue(identity.certificate)}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Assinatura do certificado">
                <Text code>{previewValue(identity.certificateSignature)}</Text>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        )}

        {verification && (
          <Alert
            type={verification.ok ? 'success' : 'error'}
            showIcon
            message={
              verification.ok
                ? 'Certificado validado pelo backend.'
                : 'O backend indicou falha na validacao do certificado.'
            }
            description={
              verification.ok
                ? `Sujeito: ${verification.subject} | Emissor: ${verification.issuer}`
                : `Motivo: ${verification.reason}`
            }
          />
        )}

        {hashes && (
          <Card size="small" title="Hashes calculados pela API" extra={<Tag color="green">Integridade</Tag>}>
            <Space direction="vertical" size={6}>
              <Text code>SHA-256: {previewValue(hashes.sha256, 120)}</Text>
              <Text code>SHA-512: {previewValue(hashes.sha512, 120)}</Text>
              <Text code>SHA3-512: {previewValue(hashes.sha3_512, 120)}</Text>
            </Space>
          </Card>
        )}

        <Card size="small" title="Nota">
          <Text type="secondary">
            A geracao e visualizacao local de chaves foi removida desta tela para manter o backend como fonte
            principal dos dados criptograficos exibidos na aplicacao.
          </Text>
        </Card>
      </Space>
    </Card>
  );
};

export default Assinaturas;

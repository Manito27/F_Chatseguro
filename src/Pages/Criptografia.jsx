import React, { useState } from 'react';
import { Button, Card, Col, Descriptions, Divider, Input, Row, Space, Tag, Typography, message } from 'antd';
import { KeyOutlined, SwapOutlined, LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { labApi } from '../utils/api';

const { Title, Text } = Typography;

const Criptografia = () => {
  const [texto, setTexto] = useState('Mensagem confidencial de teste');
  const [rsaKeys, setRsaKeys] = useState(null);
  const [dhData, setDhData] = useState(null);
  const [hashData, setHashData] = useState(null);
  const [pgpData, setPgpData] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleRSA = async () => {
    setBusy(true);
    try {
      const res = await labApi.rsa();
      setRsaKeys(res);
      message.success('Par RSA 1024 gerado (API)');
    } catch {
      message.error('Backend indisponível para RSA');
    }
    setBusy(false);
  };

  const handleDH = async () => {
    setBusy(true);
    try {
      const res = await labApi.dh();
      setDhData(res);
      message.success('Acordo DH (API) concluído');
    } catch {
      message.error('Backend indisponível para DH');
    }
    setBusy(false);
  };

  const handleHash = async () => {
    setBusy(true);
    try {
      const res = await labApi.hash(texto, 'sha256');
      const res512 = await labApi.hash(texto, 'sha512');
      const res3 = await labApi.hash(texto, 'sha3_512');
      setHashData({ sha256: res.hash, sha512: res512.hash, sha3_512: res3.hash });
    } catch {
      message.error('Backend indisponível para hash');
    }
    setBusy(false);
  };

  const handleHybrid = async () => {
    setBusy(true);
    try {
      const res = await labApi.hybrid(texto);
      setPgpData({
        cipherHex: res.cipher_base64.slice(0, 64) + '...',
        ivHex: res.iv_hex,
        wrappedKeyBase64: res.wrapped_key_base64,
        rsaPublicKeyBase64: btoa(res.rsa_public_key || ''),
      });
      if (!rsaKeys && res.rsa_public_key) {
        setRsaKeys({ public_key: res.rsa_public_key });
      }
      message.success('Cifrado híbrido (API) concluído');
    } catch {
      message.error('Backend indisponível para híbrido');
    }
    setBusy(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Title level={4} style={{ marginTop: 0 }}>
        Laboratório Criptográfico
      </Title>
      <Text type="secondary">
        Protótipo cobrindo RSA 1024, Diffie-Hellman (128 bits), hashes SHA-256/512/3-512 e cifra híbrida estilo PGP.
      </Text>

      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Input.TextArea
            rows={3}
            value={texto}
            onChange={e => setTexto(e.target.value)}
            placeholder="Mensagem para assinar / cifrar / calcular hash"
          />

          <Row gutter={[16, 16]}>
            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={<Space><KeyOutlined />RSA 1024</Space>}
                extra={<Tag color="blue">Troca / Assinatura</Tag>}
                actions={[<Button key="gen" type="primary" onClick={handleRSA} loading={busy}>Gerar par</Button>]}
              >
                {rsaKeys ? (
                  <Space direction="vertical" size={8}>
                    <Text code>Public: {btoa(rsaKeys.public_key || rsaKeys.publicKeyBase64 || '').slice(0, 48)}...</Text>
                    {(rsaKeys.private_key || rsaKeys.privateKeyBase64) && (
                      <Text code>Private: {btoa(rsaKeys.private_key || rsaKeys.privateKeyBase64).slice(0, 32)}...</Text>
                    )}
                    <Text type="secondary">Fingerprint: {rsaKeys.fingerprint_sha256?.slice(0, 32)}...</Text>
                  </Space>
                ) : (
                  <Text type="secondary">Gere um par RSA 1024 bits (permitido pelo enunciado).</Text>
                )}
              </Card>
            </Col>

            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={<Space><SwapOutlined />Diffie-Hellman</Space>}
                extra={<Tag color="green">Chave 128 bits</Tag>}
                actions={[<Button key="dh" onClick={handleDH} loading={busy}>Executar DH</Button>]}
              >
                {dhData ? (
                  <Space direction="vertical" size={6}>
                    <Text code>A = {dhData.A_hex?.slice(0, 24)}...</Text>
                    <Text code>B = {dhData.B_hex?.slice(0, 24)}...</Text>
                    <Text code>Segredo: {dhData.shared_hex?.slice(0, 24)}...</Text>
                    <Text type="secondary">SHA-256(segredo) = {dhData.shared_hash_sha256?.slice(0, 24)}...</Text>
                  </Space>
                ) : (
                  <Text type="secondary">Simulação usando primo 2048 bits (RFC3526) e expoentes aleatórios de 128 bits.</Text>
                )}
              </Card>
            </Col>

            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={<Space><LockOutlined />Hashes</Space>}
                extra={<Tag color="purple">SHA-2 & SHA-3</Tag>}
                actions={[<Button key="hash" onClick={handleHash} loading={busy}>Calcular</Button>]}
              >
                {hashData ? (
                  <Space direction="vertical" size={6}>
                    <Text code>SHA-256: {hashData.sha256.slice(0, 32)}...</Text>
                    <Text code>SHA-512: {hashData.sha512.slice(0, 32)}...</Text>
                    <Text code>SHA3-512: {hashData.sha3_512.slice(0, 32)}...</Text>
                  </Space>
                ) : (
                  <Text type="secondary">Calcula SHA-256, SHA-512 e SHA3-512 da mensagem.</Text>
                )}
              </Card>
            </Col>

            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={<Space><SafetyCertificateOutlined />PGP Híbrido</Space>}
                extra={<Tag color="gold">AES-GCM + RSA</Tag>}
                actions={[<Button key="pgp" type="dashed" onClick={handleHybrid} loading={busy}>Cifrar</Button>]}
              >
                {pgpData ? (
                  <Space direction="vertical" size={6}>
                    <Text code>Cifra: {pgpData.cipherHex}</Text>
                    <Text code>IV: {pgpData.ivHex}</Text>
                    <Text code>Chave env: {pgpData.wrappedKeyBase64.slice(0, 36)}...</Text>
                  </Space>
                ) : (
                  <Text type="secondary">Gera AES-256-GCM e cifra a chave simétrica com RSA-OAEP.</Text>
                )}
              </Card>
            </Col>
          </Row>

          <Divider />
          <Descriptions title="Resumo Técnico" column={1} size="small" bordered>
            <Descriptions.Item label="RSA">Troca/assinatura com chave 1024 bits (exigência do enunciado).</Descriptions.Item>
            <Descriptions.Item label="DH">Primo de 2048 bits (grupo 14 RFC3526), expoentes aleatórios de 128 bits.</Descriptions.Item>
            <Descriptions.Item label="Hashes">SHA-256, SHA-512 e SHA3-512 calculados pelo backend.</Descriptions.Item>
            <Descriptions.Item label="PGP">
              AES-256-GCM para confidencialidade + wrap da chave com RSA-OAEP (cifra híbrida).
            </Descriptions.Item>
          </Descriptions>
        </Space>
      </Card>
    </div>
  );
};

export default Criptografia;

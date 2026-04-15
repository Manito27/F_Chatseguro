import React, { useState } from 'react';
import { Button, Card, Descriptions, Space, Typography, Alert, Tag, message } from 'antd';
import { SafetyCertificateOutlined, ReloadOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { labApi, profileApi, certificateApi } from '../utils/api';

const { Title, Text } = Typography;

const PKI = () => {
  const [ca, setCa] = useState(null);
  const [cert, setCert] = useState(null);
  const [verify, setVerify] = useState(null);
  const [busy, setBusy] = useState(false);

  const carregar = async () => {
    setBusy(true);
    try {
      const [res, me] = await Promise.all([labApi.pki(), profileApi.me()]);
      const caCertObj = JSON.parse(res.ca_certificate || '{}');
      const userCertObj = JSON.parse(res.user_certificate || '{}');
      const verifyRes = await certificateApi.verify(me?.user?.id);

      setCa({
        cert: caCertObj.certificate || {},
        signature: caCertObj.signature || '',
      });
      setCert({
        cert: userCertObj.certificate || {},
        signature: userCertObj.signature || '',
      });
      setVerify({
        ok: !!verifyRes.valid,
        reason: verifyRes.reason || 'unknown',
        issuer: verifyRes.issuer || '-',
        subject: verifyRes.subject || '-',
      });
      message.success('PKI carregada do backend');
    } catch {
      message.error('Backend indisponivel para PKI');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>
        Infraestrutura de Chave Publica (PKI)
      </Title>
      <Text type="secondary">
        CA raiz autoassinada, emissao de certificado do usuario e verificacao real da assinatura.
      </Text>

      <Space style={{ margin: '12px 0' }} wrap>
        <Button type="primary" icon={<SafetyCertificateOutlined />} onClick={carregar} loading={busy}>
          Carregar PKI (API)
        </Button>
        <Button icon={<ReloadOutlined />} onClick={carregar} loading={busy}>
          Atualizar
        </Button>
      </Space>

      {ca && (
        <Card
          size="small"
          title="Certificado da CA"
          extra={<Tag color="blue">Autoassinado</Tag>}
          style={{ marginBottom: 12 }}
        >
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="CN">{ca.cert.subject}</Descriptions.Item>
            <Descriptions.Item label="Serial">{ca.cert.serial_number}</Descriptions.Item>
            <Descriptions.Item label="Validade">
              {ca.cert.valid_from} - {ca.cert.valid_to}
            </Descriptions.Item>
            <Descriptions.Item label="Algoritmo">{ca.cert.signature_algorithm}</Descriptions.Item>
            <Descriptions.Item label="Assinatura">
              <Text code>{(ca.signature || '').slice(0, 48)}...</Text>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      {cert && (
        <Card size="small" title="Certificado Emitido (Cliente)" extra={<Tag color="green">Assinado pela CA</Tag>}>
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="Sujeito">{cert.cert.subject}</Descriptions.Item>
            <Descriptions.Item label="Emissor">{cert.cert.issuer}</Descriptions.Item>
            <Descriptions.Item label="Serial">{cert.cert.serial_number}</Descriptions.Item>
            <Descriptions.Item label="Validade">
              {cert.cert.valid_from} - {cert.cert.valid_to}
            </Descriptions.Item>
            <Descriptions.Item label="Assinatura">
              <Text code>{(cert.signature || '').slice(0, 48)}...</Text>
            </Descriptions.Item>
          </Descriptions>

          {verify && (
            <Alert
              style={{ marginTop: 10 }}
              type={verify.ok ? 'success' : 'error'}
              icon={verify.ok ? <CheckCircleOutlined /> : undefined}
              message={verify.ok ? 'Assinatura verificada com a CA raiz.' : 'Falha na validacao do certificado.'}
              description={verify.ok ? `Sujeito: ${verify.subject} | Emissor: ${verify.issuer}` : `Motivo: ${verify.reason}`}
              showIcon
            />
          )}
        </Card>
      )}
    </Card>
  );
};

export default PKI;

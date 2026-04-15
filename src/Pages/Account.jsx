import React, { useEffect, useState } from 'react';
import { Card, Typography, Space, Button, message, Form, Input, Divider, Grid, Row, Col } from 'antd';
import { LogoutOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import { profileApi, authApi } from '../utils/api';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../utils/auth-context';

const { Title, Text } = Typography;

const Account = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const load = async () => {
    setLoading(true);
    try {
      const res = await profileApi.me();
      setProfile(res);
      form.setFieldsValue({
        username: res?.user?.username,
        email: res?.user?.email,
        first_name: res?.user?.first_name,
        last_name: res?.user?.last_name,
      });
    } catch {
      message.error('Não foi possível carregar perfil (login necessário)');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    logout();
    navigate('/');
  };

  const handleSave = async values => {
    setSaving(true);
    try {
      const updated = await profileApi.update({
        username: values.username,
        email: values.email,
        first_name: values.first_name,
        last_name: values.last_name,
      });
      setProfile(updated);
      message.success('Dados atualizados');
    } catch (err) {
      const detail =
        err?.data && typeof err.data === 'object'
          ? Object.values(err.data).flat().join(' | ')
          : 'Verifique os campos (usuário único e e-mail válido).';
      message.error(detail);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: isMobile ? 'flex-start' : 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Title level={4} style={{ margin: 0 }}>
          Minha Conta
        </Title>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading} block={isMobile}>
            Atualizar
          </Button>
          <Button danger icon={<LogoutOutlined />} onClick={handleLogout} block={isMobile}>
            Logout
          </Button>
        </Space>
      </Space>

      <Card size="small" title="Dados" style={{ marginTop: 16 }} bodyStyle={{ paddingTop: 8 }}>
        <Form layout="vertical" form={form} onFinish={handleSave} autoComplete="off">
          <Row gutter={[16, 8]}>
            <Col xs={24} md={12}>
              <Form.Item label="Usuário" name="username" rules={[{ required: true, message: 'Informe usuário' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item
                label="E-mail"
                name="email"
                rules={[{ required: true, message: 'Informe e-mail' }, { type: 'email', message: 'E-mail inválido' }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Nome" name="first_name">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="Apelido" name="last_name">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Space wrap>
            <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving} block={isMobile}>
              Salvar
            </Button>
            <Button onClick={() => form.resetFields()} disabled={saving} block={isMobile}>
              Resetar
            </Button>
          </Space>
        </Form>
      </Card>

      <Card size="small" title="Criptografia" style={{ marginTop: 16 }} bodyStyle={{ paddingTop: 8 }}>
        <Text type="secondary">Mostrando apenas prévias</Text>
        <Divider style={{ margin: '10px 0' }} />
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <div>
            <Text strong>RSA Pública</Text>
            <br />
            <Text code>{(profile?.public_key_rsa || '').slice(0, 96)}...</Text>
          </div>
          <div>
            <Text strong>DH Pública</Text>
            <br />
            <Text code>{(profile?.dh_public_key || '').slice(0, 96)}...</Text>
          </div>
          <div>
            <Text strong>Certificado</Text>
            <br />
            <Text code>{(profile?.certificate || '').slice(0, 96)}...</Text>
          </div>
        </Space>
      </Card>
    </Card>
  );
};

export default Account;

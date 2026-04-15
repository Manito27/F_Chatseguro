import React, { useEffect, useState } from 'react';
import { LockOutlined, UserOutlined, SafetyCertificateOutlined, MailOutlined } from '@ant-design/icons';
import { Button, Card, Checkbox, Form, Input, Typography, Space, Divider, message, Tabs, Grid, Row, Col } from 'antd';
import { useNavigate } from 'react-router-dom';
import { authApi, backendApi } from '../../utils/api';
import { useAuth } from '../../utils/auth-context';

const { Title, Text } = Typography;

const Login = ({ onSuccess = () => {} }) => {
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('login'); // login | register
  const navigate = useNavigate();
  const { login, user, ready } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  useEffect(() => {
    if (ready && user) {
      navigate('/app/conversas');
    }
  }, [ready, user, navigate]);

  useEffect(() => {
    void backendApi.warmup();
  }, []);

  const doLogin = (username, password) =>
    authApi
      .login(username, password)
      .then(res => {
        const fallbackUser = res.user || { username, email: res.email };
        const nextUser = login(fallbackUser) || fallbackUser;
        const displayName = nextUser.username || username;
        message.success(`Bem-vindo(a), ${displayName}!`);
        onSuccess(nextUser);
        navigate('/app/conversas');
        return res;
      })
      .catch(err => {
        const errorMessage =
          err?.message && err.message !== 'login_failed'
            ? err.message
            : 'Falha no login. Verifique credenciais e backend.';
        message.error(errorMessage);
        throw new Error('login_failed');
      });

  const handleFinish = values => {
    setLoading(true);
    if (mode === 'login') {
      doLogin(values.username, values.password).finally(() => setLoading(false));
      return;
    }

    authApi
      .register({
        username: values.username,
        email: values.email,
        password: values.password,
        confirm_password: values.confirm_password,
        first_name: values.first_name || '',
        last_name: values.last_name || '',
      })
      .then(() => doLogin(values.username, values.password))
      .catch(err => {
        const detail = err?.isNetworkError
          ? err.message
          : err?.data && typeof err.data === 'object'
            ? Object.values(err.data).flat().join(' | ')
            : 'Verifique os campos (usuário único, email válido, senhas iguais).';
        message.error(`Registro falhou: ${detail}`);
      })
      .finally(() => setLoading(false));
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 38%, #0b1221 100%)',
        position: 'relative',
        overflow: 'hidden',
        padding: isMobile ? 16 : 24,
      }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: `
            radial-gradient(1200px at 10% 10%, rgba(14,165,233,0.25), transparent 50%),
            radial-gradient(900px at 80% 15%, rgba(99,102,241,0.35), transparent 52%),
            radial-gradient(1100px at 50% 70%, rgba(16,185,129,0.25), transparent 55%)
          `,
          filter: 'blur(2px)',
        }}
      />
      <Card
        style={{
          width: '100%',
          maxWidth: 480,
          boxShadow: '0 30px 80px rgba(0,0,0,0.35)',
          backdropFilter: 'blur(14px)',
          border: '1px solid rgba(255,255,255,0.08)',
          background: 'linear-gradient(180deg, rgba(17,24,39,0.85) 0%, rgba(12,18,32,0.92) 100%)',
          color: '#e5edff',
          margin: '0 auto',
        }}
        bodyStyle={{ padding: isMobile ? '24px 22px 22px' : '32px 32px 28px' }}
      >
        <Space direction="vertical" size={4} style={{ width: '100%', textAlign: 'center' }}>
          <SafetyCertificateOutlined style={{ fontSize: 36, color: '#22d3ee' }} />
          <Title level={3} style={{ margin: 0 }}>
            ChatSeguro
          </Title>
          <Text type="secondary" style={{ color: '#9fb0c6' }}>
            Acesso seguro ao sistema de mensagens
          </Text>
        </Space>

        <Divider style={{ margin: '20px 0' }} />

        <Tabs
          activeKey={mode}
          onChange={setMode}
          items={[
            { key: 'login', label: 'Login' },
            { key: 'register', label: 'Registrar' },
          ]}
        />

        <Form layout="vertical" onFinish={handleFinish}>
          {mode === 'login' ? (
            <Form.Item label="Usuário" name="username" rules={[{ required: true, message: 'Informe usuário' }]}>
              <Input prefix={<UserOutlined />} size="large" placeholder="usuario" />
            </Form.Item>
          ) : (
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <Form.Item label="Usuário" name="username" rules={[{ required: true, message: 'Informe usuário' }, { min: 3, message: 'Usuário deve ter pelo menos 3 caracteres' }]}>
                  <Input prefix={<UserOutlined />} size="large" placeholder="usuario" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item label="E-mail" name="email" rules={[{ required: true, message: 'Informe e-mail' }, { type: 'email', message: 'E-mail inválido' }]}>
                  <Input prefix={<MailOutlined />} size="large" type="email" placeholder="seu.email@exemplo.com" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item label="Nome" name="first_name">
                  <Input size="large" placeholder="Nome" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item label="Apelido" name="last_name">
                  <Input size="large" placeholder="Apelido" />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Form.Item label="Senha" name="password" rules={[{ required: true, message: 'Informe a senha' }, { min: 6, message: 'A senha deve ter pelo menos 6 caracteres' }]}>
            <Input.Password prefix={<LockOutlined />} size="large" placeholder="••••••••" />
          </Form.Item>

          {mode === 'register' && (
            <Form.Item
              label="Confirmar senha"
              name="confirm_password"
              rules={[
                { required: true, message: 'Confirme a senha' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('As senhas não coincidem'));
                  },
                }),
              ]}
            >
              <Input.Password prefix={<LockOutlined />} size="large" placeholder="••••••••" />
            </Form.Item>
          )}

          <Form.Item style={{ marginBottom: 8 }}>
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Checkbox defaultChecked>Lembrar</Checkbox>
              <a href="#">Esqueci a senha</a>
            </Space>
          </Form.Item>

          <Button type="primary" htmlType="submit" size="large" block loading={loading}>
            {mode === 'login' ? 'Entrar' : 'Registrar e entrar'}
          </Button>
        </Form>
        <div style={{ textAlign: 'right', marginTop: 12 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            @2026_Apelido1_Apelido2_Apelido3#
          </Text>
        </div>
      </Card>
    </div>
  );
};

export default Login;

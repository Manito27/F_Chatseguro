import { useState } from "react";
import './index.css';

export default function SecureChat() {
  const [message, setMessage] = useState("");

  const messages = [
    {
      user: "Alice",
      text: "Olá! Chave pública RSA partilhada com sucesso.",
      type: "received",
      status: "verificado",
      time: "10:21",
    },
    {
      user: "Sistema",
      text: "Acordo DH concluído. Canal seguro estabelecido!",
      type: "sent",
      status: "verificado",
      time: "10:22",
    },
    {
      user: "Sistema",
      text: "Certificado CA raiz validado. PKI operacional.",
      type: "received",
      status: "verificado",
      time: "10:23",
    },
  ];

  return (
    <div className="flex h-screen bg-[#020617] text-white font-mono">
      {/* Sidebar */}
      <div className="w-64 bg-[#020617] border-r border-cyan-900 p-4">
        <h1 className="text-cyan-400 text-lg mb-6">🔐 SecureChat</h1>

        <p className="text-xs text-gray-400 mb-2">UTILIZADORES</p>
        <ul className="mb-6 space-y-2">
          <li className="text-green-400">● Alice</li>
          <li className="text-gray-400">● Bob</li>
          <li className="text-gray-400">● Carlos</li>
        </ul>

        <p className="text-xs text-gray-400 mb-2">MÓDULOS</p>
        <ul className="space-y-2 text-gray-300">
          <li>Mensagens</li>
          <li>Criptografia</li>
          <li>PKI / Certs</li>
        </ul>
      </div>

      {/* Main */}
      <div className="flex flex-col flex-1">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-cyan-900">
          <div className="flex gap-3">
            <span className="bg-green-900 px-2 py-1 text-xs rounded">
              TLS ACTIVO
            </span>
            <span className="bg-blue-900 px-2 py-1 text-xs rounded">
              RSA-1024
            </span>
            <span className="bg-purple-900 px-2 py-1 text-xs rounded">
              PGP
            </span>
          </div>

          <span className="text-xs text-gray-400">
            🔐 AES-256 • SHA-256
          </span>
        </div>

        {/* Chat */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`max-w-md p-4 rounded-lg ${
                msg.type === "sent"
                  ? "bg-green-900 ml-auto"
                  : "bg-[#0f172a]"
              }`}
            >
              <p className="text-sm">{msg.text}</p>

              <div className="text-xs text-gray-400 mt-2 flex justify-between">
                <span>sha256: abcd...1234</span>
                <span>{msg.time} ✔ {msg.status}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-cyan-900 flex gap-2">
          <input
            type="text"
            placeholder="Escreva uma mensagem cifrada..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="flex-1 bg-[#020617] border border-cyan-900 p-2 rounded text-sm"
          />

          <button className="bg-cyan-700 px-4 py-2 rounded hover:bg-cyan-600">
            ENVIAR
          </button>
        </div>

        {/* Footer */}
        <div className="text-xs text-center p-2 text-gray-500 border-t border-cyan-900">
          Sistema Seguro: TLS • RSA • AES • SHA
          <br />
          @2026_Apelido1_Apelido2_Apelido3#
        </div>
      </div>
    </div>
  );
}
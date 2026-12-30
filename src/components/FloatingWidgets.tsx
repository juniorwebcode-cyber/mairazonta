import { Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildWhatsAppDirectUrl } from '../lib/format.ts';
import type { StoreSettings } from '../types.ts';

interface FloatingWidgetsProps {
  settings: StoreSettings;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  isError?: boolean;
}

const BIA_AVATAR = '/src/assets/images/bia_assistente_virtual_1798632046501.jpg';

const QUICK_PROMPTS = [
  'O que tem na Coleção Be Life?',
  'Como cuidar das semijoias?',
  'Quando é o Bazar das Amigas?',
  'Quero falar no WhatsApp',
];

function OfficialWhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 fill-white" aria-hidden="true">
      <path d="M16.004 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.256.59 4.46 1.71 6.404L3.08 28.8l6.58-1.726a12.74 12.74 0 0 0 6.344 1.686h.005c7.068 0 12.796-5.73 12.796-12.8 0-3.42-1.33-6.634-3.748-9.052A12.71 12.71 0 0 0 16.004 3.2Zm0 23.404h-.004a10.6 10.6 0 0 1-5.405-1.48l-.388-.23-3.904 1.024 1.042-3.806-.252-.4a10.57 10.57 0 0 1-1.622-5.64c0-5.847 4.758-10.604 10.608-10.604 2.832 0 5.495 1.104 7.498 3.108a10.535 10.535 0 0 1 3.105 7.5c0 5.848-4.758 10.604-10.605 10.604Zm5.816-7.94c-.318-.16-1.886-.93-2.178-1.037-.292-.106-.505-.16-.718.16-.212.318-.824 1.036-1.01 1.248-.186.213-.372.24-.69.08-.319-.16-1.345-.496-2.562-1.58-.947-.844-1.586-1.888-1.772-2.206-.186-.32-.02-.492.14-.65.143-.143.319-.372.478-.558.16-.186.212-.32.318-.532.106-.212.053-.398-.026-.558-.08-.16-.718-1.728-.984-2.366-.259-.622-.522-.537-.718-.547l-.61-.01c-.213 0-.558.08-.85.398-.292.32-1.116 1.09-1.116 2.658 0 1.568 1.142 3.082 1.302 3.295.16.212 2.247 3.432 5.445 4.812.76.328 1.354.524 1.817.67.764.243 1.46.208 2.01.126.613-.092 1.886-.77 2.152-1.515.266-.744.266-1.382.186-1.515-.08-.132-.292-.212-.61-.372Z" />
    </svg>
  );
}

function OfficialInstagramIcon() {
  return (
    <svg viewBox="0 0 32 32" className="w-6 h-6 fill-white" aria-hidden="true">
      <path d="M16 7.82c2.664 0 2.98.01 4.032.058.972.045 1.5.207 1.852.344.466.181.798.398 1.148.747.35.35.566.682.747 1.148.137.352.3.88.344 1.852.048 1.052.058 1.368.058 4.031 0 2.664-.01 2.98-.058 4.032-.045.972-.207 1.5-.344 1.852a3.09 3.09 0 0 1-.747 1.148 3.09 3.09 0 0 1-1.148.747c-.352.137-.88.3-1.852.344-1.052.048-1.368.058-4.032.058-2.663 0-2.98-.01-4.031-.058-.972-.045-1.5-.207-1.852-.344a3.09 3.09 0 0 1-1.148-.747 3.09 3.09 0 0 1-.747-1.148c-.137-.352-.3-.88-.344-1.852-.048-1.052-.058-1.368-.058-4.032 0-2.663.01-2.98.058-4.031.045-.972.207-1.5.344-1.852.181-.466.398-.798.747-1.148a3.09 3.09 0 0 1 1.148-.747c.352-.137.88-.3 1.852-.344 1.052-.048 1.368-.058 4.031-.058ZM16 5.95c-2.71 0-3.05.012-4.115.06-1.063.049-1.79.217-2.425.464a4.89 4.89 0 0 0-1.77 1.153 4.89 4.89 0 0 0-1.153 1.77c-.247.636-.415 1.362-.464 2.425C6.025 12.887 6.013 13.226 6.013 16s.012 3.113.06 4.178c.049 1.063.217 1.79.464 2.425.255.658.597 1.216 1.153 1.77.554.556 1.112.898 1.77 1.153.636.247 1.362.415 2.425.464 1.065.048 1.404.06 4.115.06s3.05-.012 4.115-.06c1.063-.049 1.79-.217 2.425-.464a4.89 4.89 0 0 0 1.77-1.153 4.89 4.89 0 0 0 1.153-1.77c.247-.636.415-1.362.464-2.425.048-1.065.06-1.404.06-4.178s-.012-3.113-.06-4.178c-.049-1.063-.217-1.79-.464-2.425a4.89 4.89 0 0 0-1.153-1.77 4.89 4.89 0 0 0-1.77-1.153c-.636-.247-1.362-.415-2.425-.464C19.05 5.962 18.71 5.95 16 5.95Zm0 4.918a5.132 5.132 0 1 0 0 10.264 5.132 5.132 0 0 0 0-10.264Zm0 8.463a3.331 3.331 0 1 1 0-6.662 3.331 3.331 0 0 1 0 6.662Zm6.535-8.668a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0Z" />
    </svg>
  );
}

export function FloatingWidgets({ settings }: FloatingWidgetsProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Olá! Eu sou a Bia, consultora da ${settings.storeName} Semijoias. Posso te ajudar a escolher peças da Coleção Be Life, brincos orgânicos, pulseiras riviera, lenços de cetim, dicas de cuidados, informações do Bazar das Amigas ou te encaminhar direto para o WhatsApp ${settings.whatsappDisplay}!`,
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, chatOpen, sending]);

  const whatsappUrl = buildWhatsAppDirectUrl(
    settings.whatsappNumber,
    `Olá ${settings.storeName}! Vim pela loja online e gostaria de atendimento.`
  );

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: nextHistory
            .filter((m) => !m.isError)
            .slice(-6)
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Estou com uma pequena instabilidade agora. Você pode falar direto com nossa equipe pelo WhatsApp ou Instagram abaixo!',
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply || ''),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Não consegui me conectar agora. Clique no botão do WhatsApp ou Instagram logo abaixo para falar direto com a ${settings.storeName}!`,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      {/* RIGHT SIDE: Official Instagram & WhatsApp floating buttons */}
      <div className="fixed bottom-5 right-4 sm:right-5 z-30 flex flex-col items-end gap-2.5 print:hidden">
        <a
          href={settings.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Instagram oficial ${settings.storeName}`}
          title="Instagram oficial"
          style={{
            background:
              'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
          }}
          className="group touch-manipulation relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-[0_8px_22px_rgba(214,36,159,0.32)] transition-transform duration-200 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83276]"
        >
          <OfficialInstagramIcon />
          <span className="pointer-events-none hidden md:block absolute right-14 px-2.5 py-1 rounded-lg bg-[#1A1116] text-white text-xs font-medium whitespace-nowrap opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all">
            {settings.instagramHandle}
          </span>
        </a>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`WhatsApp oficial ${settings.storeName}`}
          title="WhatsApp oficial"
          className="group touch-manipulation relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#25D366] flex items-center justify-center shadow-[0_8px_22px_rgba(37,211,102,0.38)] transition-transform duration-200 hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
        >
          <OfficialWhatsAppIcon />
          <span className="pointer-events-none hidden md:block absolute right-14 px-2.5 py-1 rounded-lg bg-[#1E1518] text-white text-xs font-medium whitespace-nowrap opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all">
            WhatsApp
          </span>
        </a>
      </div>

      {/* LEFT SIDE: Humanized Virtual Assistant (Bia) */}
      <div className="fixed bottom-5 left-4 sm:left-5 z-30 flex flex-col items-start gap-3 print:hidden">
        {chatOpen && (
          <div
            role="dialog"
            aria-label="Assistente virtual Bia"
            className="w-[calc(100vw-2rem)] sm:w-[360px] max-h-[70dvh] bg-[#FAF7F4] border border-[#DED4CA] shadow-[0_24px_64px_rgba(18,13,16,0.28)] flex flex-col overflow-hidden animate-fade-up"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-[#120D10] text-[#FAF7F4] flex items-center justify-between gap-3 border-b border-[#D9C3A1]/20">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={BIA_AVATAR}
                  alt={`Bia — Consultora ${settings.storeName}`}
                  decoding="async"
                  className="w-10 h-10 rounded-full object-cover object-top ring-1 ring-[#D9C3A1]/70 shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-lg font-medium leading-tight truncate">Bia</p>
                  <p className="text-[11px] text-[#E7CBA0] leading-tight truncate">
                    Consultora {settings.storeName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Fechar conversa com a Bia"
                className="w-8 h-8 flex items-center justify-center text-[#FAF7F4]/75 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#FAF7F4]"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <img
                      src={BIA_AVATAR}
                      alt="Bia"
                      className="w-6 h-6 rounded-full object-cover object-top shrink-0"
                    />
                  )}
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#7A1F3D] text-[#FAF7F4]'
                        : 'bg-white text-[#161114] border border-[#E3DAD1]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {sending && (
                <div className="flex items-end gap-2 justify-start">
                  <img
                    src={BIA_AVATAR}
                    alt="Bia"
                    className="w-6 h-6 rounded-full object-cover object-top shrink-0"
                  />
                  <div className="px-3.5 py-2.5 bg-white border border-[#E3DAD1] text-xs text-[#685D60]">
                    Bia está digitando...
                  </div>
                </div>
              )}

              {/* Quick suggestions */}
              {messages.length <= 2 && !sending && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-[#5B5054] bg-white border border-[#DED4CA] hover:border-[#7A1F3D] hover:text-[#7A1F3D] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Social forwarding strip */}
            <div className="px-4 py-2.5 bg-white border-t border-[#E8DFD6] flex items-center gap-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold tracking-[0.04em] text-white bg-[#25D366] hover:brightness-95 transition"
              >
                <span>Ir para o WhatsApp</span>
              </a>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold tracking-[0.04em] text-[#FAF7F4] bg-[#120D10] hover:bg-[#7A1F3D] transition"
              >
                <span>Abrir Instagram</span>
              </a>
            </div>

            {/* Input bar */}
            <form
              onSubmit={handleSubmit}
              className="p-2.5 bg-white border-t border-[#E3DAD1] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte algo para a Bia..."
                maxLength={400}
                className="flex-1 px-3.5 py-2 text-xs bg-[#FAF7F4] border border-[#DED4CA] focus:outline-none focus:border-[#7A1F3D]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Enviar mensagem"
                className="w-9 h-9 bg-[#120D10] text-[#FAF7F4] flex items-center justify-center hover:bg-[#7A1F3D] disabled:opacity-45 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Compact floating Bia launcher button */}
        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label={chatOpen ? 'Fechar Bia' : `Falar com Bia, consultora ${settings.storeName}`}
          className="group touch-manipulation inline-flex items-center gap-2.5 p-1 pr-3.5 sm:pr-4 bg-[#120D10]/94 backdrop-blur-md border border-[#D9C3A1]/40 rounded-full shadow-[0_12px_30px_rgba(18,13,16,0.28)] hover:border-[#E7CBA0] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
        >
          <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden ring-1 ring-[#E7CBA0]/70 shrink-0">
            <img
              src={BIA_AVATAR}
              alt="Bia"
              decoding="async"
              className="w-full h-full object-cover object-top"
            />
          </span>
          <span className="text-left leading-tight">
            <span className="block text-xs font-semibold text-[#FAF7F4] group-hover:text-[#E7CBA0] transition-colors">
              Bia
            </span>
            <span className="block text-[10px] text-[#C8B9B2]">
              {chatOpen ? 'Fechar' : 'Consultora'}
            </span>
          </span>
        </button>
      </div>
    </>
  );
}

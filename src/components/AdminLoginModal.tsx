import { Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface AdminLoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, email: string) => void;
}

export function AdminLoginModal({ open, onClose, onSuccess }: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Login ou senha incorretos.');
        return;
      }
      setEmail('');
      setPassword('');
      onSuccess(data.token, data.email);
    } catch {
      setError('Erro de conexão ao autenticar. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#241B1E]/60 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Acesso ao painel administrativo"
    >
      <div
        className="w-full max-w-sm bg-[#FAF7F4] border border-[#E3DAD1] shadow-2xl p-6 md:p-7 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar login"
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-[#685D60] hover:bg-[#F2ECE6] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6 space-y-1.5">
          <div className="w-10 h-10 bg-[#120D10] flex items-center justify-center text-[#E7CBA0] mb-3">
            <Lock className="w-4 h-4" />
          </div>
          <h2 className="font-display text-3xl font-medium text-[#161114] leading-none">
            Painel Admin
          </h2>
          <p className="text-sm text-[#685D60]">
            Entre com suas credenciais para gerenciar peças, pedidos e configurações da Maira Zonta Semijoias.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-[#FDF0F3] border border-[#E2BCC7] text-xs font-medium text-[#7A1F3D]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-email"
              className="block text-[11px] tracking-[0.06em] uppercase font-medium text-[#161114] mb-1"
            >
              E-mail
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@x.com"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED4CA] focus:outline-none focus:border-[#7A1F3D]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[11px] tracking-[0.06em] uppercase font-medium text-[#161114] mb-1"
            >
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DED4CA] focus:outline-none focus:border-[#7A1F3D]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 text-[12px] tracking-[0.09em] uppercase font-medium text-[#FAF7F4] bg-[#120D10] hover:bg-[#7A1F3D] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'Entrando...' : 'Entrar no painel'}
          </button>
        </form>
      </div>
    </div>
  );
}

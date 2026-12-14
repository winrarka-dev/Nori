import { useState } from 'react'
import { LoginSchema } from '../../schemas/auth.schema'
import { API_URL } from "../../config";

interface LoginFormProps {
    onSuccess: (user: { id: string; email: string; username: string }) => void
    onSwitchToRegister: () => void
}

export const LoginForm = ({ onSuccess, onSwitchToRegister}: LoginFormProps) => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
  };
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  const result = LoginSchema.safeParse(formData);

  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    result.error.issues.forEach((issue) => {
      const fieldName = String(issue.path[0]);
      fieldErrors[fieldName] = issue.message;
    });
    setErrors(fieldErrors);
    return;
  }

  setErrors({});
  setServerError('');
  setIsLoading(true);

  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(result.data),
    });

    const data = await response.json();

    if (!response.ok) {
      setServerError(data.message || 'Login failed');
      return;
    }
    if (data.token) localStorage.setItem("token", data.token);
    onSuccess(data.user);
      } catch {
        setServerError('Cannot connect to server');
      } finally {
        setIsLoading(false);
      }
    }
  return (
    <div className="flex flex-col items-center w-full max-w-md gap-3 text-white">
      <div className="pointer-events-none absolute -top-20 -left-20 w-92 h-92 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 translate-x-96 -translate-y-1/2 w-72 h-72  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 w-92 h-92 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-76 -translate-y-210 w-172 h-122  rounded-full bg-indigo-500/35 blur-3xl" />

      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-172 -translate-y-1/2 w-52 h-52  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-96 translate-y-79 w-82 h-72  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute -top-20 -right-20 w-92 h-92 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -right-20 w-92 h-92 rounded-full bg-sky-500/20 blur-3xl" />

      <div className="rounded-xl w-full text-center py-2 text-2xl font-bold bg-gray-700">
        Log In
      </div>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 px-8 pt-8 pb-5 w-full max-w-md rounded-xl bg-gray-700 text-black"
        noValidate
      >
        <div className="flex items-center gap-4 text-white">
          <label htmlFor="login-email" className="w-28 shrink-0 font-bold text-lg">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            placeholder="email"
            name="email"
            required
            value={formData.email}
            onChange={handleChange}
            className="w-full bg-gray-800 outline-none px-3 py-2 rounded-xl hover:bg-gray-600 hover:placeholder-gray-300 transition-colors duration-200"
          />
        </div>
        <span className="text-sm ml-32 min-h-5 text-red-500">{errors.email}</span>

        <div className="flex items-center gap-4 text-white">
          <label htmlFor="login-password" className="w-28 shrink-0 font-bold text-lg">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            placeholder="password"
            name="password"
            required
            value={formData.password}
            onChange={handleChange}
            className="w-full bg-gray-800 outline-none px-3 py-2 rounded-xl hover:bg-gray-600 hover:placeholder-gray-300 transition-colors duration-200"
          />
        </div>
        <span className="text-sm ml-32 min-h-5 text-red-500">{errors.password}</span>

        {serverError && (
          <p className="text-center text-sm text-red-500 mt-1">{serverError}</p>
        )}

        <div className="mt-4 flex flex-col items-center gap-3">
          <button
            type="submit"
            disabled={isLoading}
            className="w-50 py-2 rounded-xl cursor-pointer bg-gray-800 hover:bg-gray-900 text-amber-50 hover:text-white transition-colors duration-200"
          >
            {isLoading ? 'Loading...' : 'Enter'}
          </button>
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="text-sm text-gray-300 hover:text-white cursor-pointer transition-colors"
          >
            Don&apos;t have an account? Register
          </button>
        </div>
      </form>
    </div>
  )
}
    
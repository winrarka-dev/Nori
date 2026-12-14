import { useState } from 'react';
import { RegisterSchema } from '../../schemas/auth.schema';
import { API_URL } from "../../config";

interface RegisterFormProps {
  onSuccess: (user: {id: string; email: string; username: string}) => void
  onSwitchToLogin: () => void;
}

export const RegisterForm = ({onSuccess, onSwitchToLogin}: RegisterFormProps) => {
  const [formData, setFormData ] = useState({
    email: '',
    username: '',
    password: '',
    confirm: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('')
  const [isLoading, setIsLoading] = useState(false)


  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    })
  }

  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    
    const result = RegisterSchema.safeParse(formData)
    
    if(!result.success) {
      const fieldErrors: Record<string, string> = {}
      result.error.issues.forEach((issue) => {
        const fieldName = String(issue.path[0])
        fieldErrors[fieldName] = issue.message
      })
      setErrors(fieldErrors)
      return
    }

    setErrors({})
    setServerError('')
    setIsLoading(true)
    
    
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: result.data.email,
          username: result.data.username,
          password: result.data.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setServerError(data.message || 'Registration failed');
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
    <div className='flex flex-col items-center w-full max-w-md gap-3  text-white'>
      <div className="pointer-events-none absolute -top-20 -left-20 w-92 h-92 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 translate-x-96 -translate-y-1/2 w-72 h-72  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 w-92 h-92 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-76 -translate-y-210 w-172 h-122  rounded-full bg-indigo-500/35 blur-3xl" />

      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-172 -translate-y-1/2 w-52 h-52  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-96 translate-y-79 w-82 h-72  rounded-full bg-indigo-500/35 blur-3xl" />
      <div className="pointer-events-none absolute -top-20 -right-20 w-92 h-92 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -right-20 w-92 h-92 rounded-full bg-sky-500/20 blur-3xl" />

      <div className="border-2 border-none rounded-xl w-full text-center  py-2 text-2xl font-bold bg-gray-700">
        Register
      </div>
      <form onSubmit={handleSubmit} className="sign-up flex flex-col gap-2 border-none px-8 pt-8 pb-5 w-full max-w-md rounded-xl bg-gray-700  text-black" noValidate>
        <div className="sign-up flex items-center gap-4 text-white">
          <label htmlFor="reg-email" className='w-28 shrink-0 font-bold text-lg '>Email</label>
          <input 
            id="reg-email"
            type="email" 
            placeholder="email"
            name="email"
            required
            value={formData.email}
            onChange={handleChange}
            className=" sign-up__input js-input-email border-none bg-gray-800 outline-none px-3 py-2 rounded-xl hover:bg-gray-600 hover:placeholder-gray-300 transition-colors duration-200" 
            aria-invalid={!!errors.email}
            aria-describedby="error-email"
            />
        </div>
        <span id='error-email' className='error-input text-sm ml-32 min-h-5 text-red-500'>
          {errors.email}
        </span>
        <div className="sign-up flex items-center gap-4 text-white">
          <label htmlFor="reg-username" className='w-28 shrink-0 font-bold text-lg '>Username</label>
          <input 
            id="reg-username"
            type="text" 
            placeholder="username"
            maxLength={18}
            minLength={5}
            name="username"
            required
            value={formData.username}
            onChange={handleChange}
            className=" sign-up__input js-input-username border-none bg-gray-800 outline-none px-3 py-2 rounded-xl hover:bg-gray-600 hover:placeholder-gray-300  transition-colors duration-200" 
            aria-invalid={!!errors.username}
            aria-describedby="error-username"
          />
        </div>
        <span id='error-username' className='error-input text-sm ml-32 min-h-5 text-red-500'>
          {errors.username}
        </span>
        <div className="sign-up flex items-center gap-4 text-white">
          <label htmlFor="reg-password "className='w-28 shrink-0 font-bold text-lg '>Password</label>
          <input 
            id="reg-password"
            type="text" 
            placeholder="password"
            maxLength={20}
            minLength={6}
            name="password"
            required
            value={formData.password}
            onChange={handleChange}
            className=" sign-up__input js-input-password border-none bg-gray-800 outline-none px-3 py-2 rounded-xl hover:bg-gray-600 hover:placeholder-gray-300  transition-colors duration-200"
            aria-invalid={!!errors.password}
            aria-describedby="error-password" 
          />
        </div>
        <span id='error-password' className='error-input text-sm ml-32 min-h-5 text-red-500'>
          {errors.password}
        </span>
        <div className="sign-up flex items-center gap-4 text-white">
          <label htmlFor="reg-confirm " className='w-28 shrink-0 font-bold text-lg '>Confirm</label>
          <input 
            id="reg-confirm"
            type="text" 
            placeholder="confirm password"
            maxLength={20}
            minLength={6}
            name="confirm"
            required
            value={formData.confirm}
            onChange={handleChange}
            className=" sign-up__input js-input-confirm border-none bg-gray-800 outline-none px-3 py-2 rounded-xl  hover:bg-gray-600 hover:placeholder-gray-300  transition-colors duration-200"
            aria-invalid={!!errors.confirm}
            aria-describedby="error-confirm"  
          />
        </div>
        <span id='error-confirm' className='error-input text-sm ml-32 min-h-5 text-red-500'>
          {errors.confirm}
        </span>
        
        {serverError && (
          <p className="text-center text-sm text-red-500 mt-1">{serverError} </p>
        )}

        <div className="reg-submit mt-4 flex flex-col items-center gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="border-2 w-50 py-2 rounded-xl my-1 cursor-pointer border-none bg-gray-800 hover:bg-gray-900 text-amber-50 hover:text-white transition-colors duration-200" 
          >
            {isLoading ? 'Loading...' : 'Enter'}
          </button>
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="text-sm text-gray-300 hover:text-white cursor-pointer transition-colors"
          >
            Already have an account? Log In
          </button>
        </div>
          
      </form>
    </div>
    
  )
    
}
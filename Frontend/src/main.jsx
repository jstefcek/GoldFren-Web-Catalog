import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import UnsavedChangesProvider from './components/ui/UnsavedChangesProvider'
import App from './App'
import './index.css'

const queryClient = new QueryClient()
const router = createBrowserRouter([{
  path: '*',
  element: <UnsavedChangesProvider><App /></UnsavedChangesProvider>,
}])

window.addEventListener('vite:preloadError', (event) => {
  // An open tab can request a chunk removed by a newer deployment.
  const reloadKey = 'goldfren:reloaded-build'
  try {
    if (sessionStorage.getItem(reloadKey) === import.meta.url) return
    sessionStorage.setItem(reloadKey, import.meta.url)
  } catch {
    return
  }
  event.preventDefault()
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
)

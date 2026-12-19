import type { AppProps } from 'next/app'
import { MemoryRouter } from 'react-router-dom'

export default function LegacyPagesApp({ Component, pageProps, router }: AppProps) {
  return (
    <MemoryRouter initialEntries={[router.asPath]}>
      <Component {...pageProps} />
    </MemoryRouter>
  )
}

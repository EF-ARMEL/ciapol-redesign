/* Layout racine de l'administration Payload (gabarit officiel Payload 3). */
import config from '@payload-config'
import '@payloadcms/next/css'
import type { ServerFunctionClient } from 'payload'
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts'
import { Anton } from 'next/font/google'
import React from 'react'

import { importMap } from './admin/importMap'
import './custom.css'
import './dashboard.css'
import './nav.css'
import './views.css'
import './fields.css'

// Police de titre du site public, hébergée localement par Next (aucun appel externe à l'exécution).
const anton = Anton({ subsets: ['latin'], weight: '400', display: 'swap' })
const fontVars = `:root{--ciapol-display:${anton.style.fontFamily};}`

type Args = { children: React.ReactNode }

const serverFunction: ServerFunctionClient = async function (args) {
  'use server'
  return handleServerFunctions({ ...args, config, importMap })
}

const Layout = ({ children }: Args) => (
  <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
    <style href="ciapol-fonts" precedence="default">
      {fontVars}
    </style>
    {children}
  </RootLayout>
)

export default Layout

/* Layout racine de l'administration Payload (gabarit officiel Payload 3). */
import config from '@payload-config'
import '@payloadcms/next/css'
import type { ServerFunctionClient } from 'payload'
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts'
import { Fraunces, Inter } from 'next/font/google'
import React from 'react'

import { importMap } from './admin/importMap'
import './custom.css'
import './dashboard.css'
import './nav.css'
import './views.css'
import './fields.css'

// Polices de la direction « Lagune » : Fraunces (titres) et Inter (interface),
// hébergées localement par Next (aucun appel externe à l'exécution).
const fraunces = Fraunces({ subsets: ['latin'], weight: ['400', '600'], display: 'swap' })
const inter = Inter({ subsets: ['latin'], display: 'swap' })
const fontVars = `:root{--ciapol-display:${fraunces.style.fontFamily};--ciapol-body:${inter.style.fontFamily};}`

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

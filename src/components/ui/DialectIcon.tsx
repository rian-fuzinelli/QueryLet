import type { DialectId } from '../../features/sql-formatter/dialects'
import { cn } from '../../lib/cn'
import db2 from '../../assets/dialects/ibm.svg'
import mariadb from '../../assets/dialects/mariadb.svg'
import mysql from '../../assets/dialects/mysql.svg'
import oracle from '../../assets/dialects/oracle.svg'
import postgresql from '../../assets/dialects/postgresql.svg'
import sqlite from '../../assets/dialects/sqlite.svg'
import tsql from '../../assets/dialects/microsoftsqlserver.svg'

/** The databases' own logos (Devicon and Iconify "logos" sets; Db2 uses IBM's mark). */
const ICONS: Record<DialectId, string> = { postgresql, mysql, mariadb, sqlite, tsql, oracle, db2 }

/** A database logo, drawn as-is with no tile behind it. */
export function DialectIcon({ dialect, className }: { dialect: DialectId; className?: string }) {
  return <img src={ICONS[dialect]} alt="" aria-hidden="true" draggable={false} className={cn('!size-5 shrink-0 object-contain', className)} />
}

#!/bin/sh
# Ronda 2: corre el motor de la primera ronda con los escenarios nuevos y resultados en ronda-2/resultados.
cd "$(dirname "$0")/../../.." && exec node auditoria-extrema/motor/simular.mjs --modulo auditoria-extrema/ronda-2/motor/escenarios2.mjs --res auditoria-extrema/ronda-2/resultados "$@"

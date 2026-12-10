import {Player} from '../models/player'

const PLACEHOLDER_PATTERN = /\b(sin apellido|jugador)\b/g

export const normaliseText = (value: string): string =>
    value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()

const cleanPlayerText = (value: string): string =>
    normaliseText(value)
        .replace(PLACEHOLDER_PATTERN, ' ')
        .replace(/\s+/g, ' ')
        .trim()

const levenshteinDistance = (a: string, b: string): number => {
    if (a === b) return 0
    if (a.length === 0) return b.length
    if (b.length === 0) return a.length

    const matrix: number[][] = Array.from({length: a.length + 1}, (_, i) => [i])
    for (let j = 0; j <= b.length; j++) {
        matrix[0][j] = j
    }

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            )
        }
    }

    return matrix[a.length][b.length]
}

const buildCompactVariants = (cleanText: string): {tokens: string[], compact: string, reversedCompact: string} => {
    const tokens = cleanText.split(' ').filter(Boolean)
    return {
        tokens,
        compact: tokens.join(''),
        reversedCompact: [...tokens].reverse().join('')
    }
}

export const splitFullName = (fullName: string): {firstName: string, lastName: string} => {
    const cleaned = fullName
        .replace(/\bsin apellido\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim()

    const parts = cleaned.split(' ').filter(Boolean)
    return {
        firstName: parts[0] || 'Jugador',
        lastName: parts.slice(1).join(' ') || 'Sin Apellido'
    }
}

export const findMatchingPlayer = (
    teamPlayers: Player[],
    fullName: string,
    number?: number
): Player | undefined => {
    const incomingClean = cleanPlayerText(fullName)
    const incoming = buildCompactVariants(incomingClean)

    if (incoming.compact) {
        // Level 1: Exact, reversed order, or joined without spaces
        const exactMatch = teamPlayers.find((p) => {
            const cand = buildCompactVariants(cleanPlayerText(`${p.first_name} ${p.last_name}`))
            if (!cand.compact) return false

            const sameTokens =
                incoming.tokens.length === cand.tokens.length &&
                incoming.tokens.every((t) => cand.tokens.includes(t))

            return (
                sameTokens ||
                incoming.compact === cand.compact ||
                incoming.compact === cand.reversedCompact ||
                incoming.reversedCompact === cand.compact
            )
        })

        if (exactMatch) return exactMatch

        // Level 2: Typo tolerance via Levenshtein distance
        if (incoming.compact.length >= 5) {
            const maxAllowedDist = incoming.compact.length <= 8 ? 1 : 2
            let bestMatch: Player | undefined
            let bestDist = Infinity

            for (const p of teamPlayers) {
                const cand = buildCompactVariants(cleanPlayerText(`${p.first_name} ${p.last_name}`))
                if (cand.compact.length < 5) continue

                const dist = Math.min(
                    levenshteinDistance(incoming.compact, cand.compact),
                    levenshteinDistance(incoming.compact, cand.reversedCompact)
                )

                if (dist <= maxAllowedDist && dist < bestDist) {
                    bestDist = dist
                    bestMatch = p
                }
            }

            if (bestMatch) return bestMatch
        }
    }

    // Level 3: Jersey number fallback (never match on 0).
    // Only match by jersey when there is no distinct incoming name, or when
    // the candidate name shows reasonable similarity to avoid merging distinct players.
    if (typeof number === 'number' && number > 0) {
        const sameNumberCandidates = teamPlayers.filter((p) => p.number === number)
        if (sameNumberCandidates.length === 0) {
            return undefined
        }

        if (!incoming.compact) {
            return sameNumberCandidates[0]
        }

        for (const p of sameNumberCandidates) {
            const cand = buildCompactVariants(cleanPlayerText(`${p.first_name} ${p.last_name}`))
            if (!cand.compact) continue

            const dist = Math.min(
                levenshteinDistance(incoming.compact, cand.compact),
                levenshteinDistance(incoming.compact, cand.reversedCompact)
            )
            const maxLen = Math.max(incoming.compact.length, cand.compact.length, 1)
            const similarity = 1 - dist / maxLen

            const sharesInitialOrSubstr =
                incoming.compact[0] === cand.compact[0] ||
                incoming.compact.includes(cand.compact) ||
                cand.compact.includes(incoming.compact)

            if (similarity >= 0.5 || (dist <= 3 && sharesInitialOrSubstr)) {
                return p
            }
        }
    }

    return undefined
}
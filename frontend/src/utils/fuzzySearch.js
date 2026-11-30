function calculateLevenshtein(source, target) {
  const m = source.length;
  const n = target.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const matrix = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= n; j += 1) matrix[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = source[i - 1] === target[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[m][n];
}

function isSubsequence(query, target) {
  let queryIndex = 0;
  for (let targetIndex = 0; targetIndex < target.length && queryIndex < query.length; targetIndex += 1) {
    if (target[targetIndex] === query[queryIndex]) {
      queryIndex += 1;
    }
  }
  return queryIndex === query.length;
}

export function filterMenuItems(items, searchQuery, selectedCategory) {
  const normalizedQuery = String(searchQuery || '').trim().toLowerCase();

  return items
    .filter((item) => {
      if (selectedCategory !== 'Semua' && item.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;

      const nameLower = item.name.toLowerCase();
      const combined = `${nameLower} ${item.category.toLowerCase()} ${item.keywords.join(' ')}`;

      if (combined.includes(normalizedQuery)) return true;

      const words = combined.split(/\s+/);
      if (normalizedQuery.length >= 2) {
        for (const word of words) {
          if (
            isSubsequence(normalizedQuery, word) &&
            normalizedQuery.length >= Math.min(2, word.length)
          ) {
            return true;
          }
          if (
            normalizedQuery.length >= 3 &&
            calculateLevenshtein(normalizedQuery, word) <= (normalizedQuery.length >= 5 ? 2 : 1)
          ) {
            return true;
          }
        }
        if (
          normalizedQuery.length >= 3 &&
          isSubsequence(normalizedQuery, nameLower.replace(/\s+/g, ''))
        ) {
          return true;
        }
      }
      return false;
    })
    .map((item) => {
      const isExact =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery);
      return {
        ...item,
        fuzzyMatched: Boolean(normalizedQuery) && !isExact
      };
    });
}

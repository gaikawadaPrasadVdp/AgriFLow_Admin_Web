module.exports = {
  root: true,
  extends: [
    'next/core-web-vitals'
  ],
  ignorePatterns: ['dist', '.next', '.eslintrc.cjs'],
  rules: {
    'react/prop-types': 'off',
    'react/no-unescaped-entities': 'off'
  },
}

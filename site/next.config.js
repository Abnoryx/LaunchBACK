module.exports = { reactStrictMode: true, experimental: { outputFileTracingIncludes: { '/api/*': ['./private/**/*'] } },
  rewrites: async () => [{ source: '/', destination: '/planner/index.html' }],
  redirects: async () => [{ source: '/planner', destination: '/', permanent: false }] };

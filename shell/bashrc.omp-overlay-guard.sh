# ── omp modelRoles 오버레이 ────────────────────────────────────────────
# 18.x 업그레이드 마이그레이션이 global config.yml 의 modelRoles 를 날린 적이
# 있다. 오버레이는 settings API 에서 읽기 전용이라 마이그레이션이 못 건드리고
# 우선순위가 global 보다 높다 (docs/config-usage.md:160,166).
# 파일이 없으면 env var 자체를 설정하지 않는다 — 없는 오버레이를 가리키면
# omp 가 startup 에서 hard error 로 죽기 때문이다 (config-usage.md:173).
[ -f "$HOME/.omp/agent/roles.overlay.yml" ] && \
  export PI_CONFIG_FILES="$HOME/.omp/agent/roles.overlay.yml"

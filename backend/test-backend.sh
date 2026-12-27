#!/bin/bash
# Teste rápido do backend Nemotron Studio
# Uso: ./test-backend.sh

BASE_URL="http://localhost:8000"
PASS=0
FAIL=0

echo "🧪 Testando Nemotron Studio Backend..."
echo ""

# 1. Health check
echo -n "1. Health check... "
CODE=$(curl -s -o /dev/null -w "%{http_code}" $BASE_URL/api/health)
if [ "$CODE" = "200" ]; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA ($CODE)"; FAIL=$((FAIL+1)); fi

# 2. Register
echo -n "2. Registro de usuário... "
RESP=$(curl -s -X POST $BASE_URL/api/auth/register -H "Content-Type: application/json" -d '{"email":"teste@beta.com","password":"123456","full_name":"Teste Beta"}')
if echo "$RESP" | grep -q '"id"'; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA: $RESP"; FAIL=$((FAIL+1)); fi

# 3. Login
echo -n "3. Login... "
TOKEN=$(curl -s -X POST $BASE_URL/api/auth/login -H "Content-Type: application/x-www-form-urlencoded" -d 'username=teste@beta.com&password=123456' | python3 -c "import sys,json; print(json.load(sys.stdin).get('access_token',''))" 2>/dev/null)
if [ -n "$TOKEN" ]; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA"; FAIL=$((FAIL+1)); fi

# 4. Get me
echo -n "4. /auth/me... "
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" $BASE_URL/api/auth/me)
if [ "$CODE" = "200" ]; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA ($CODE)"; FAIL=$((FAIL+1)); fi

# 5. Create project
echo -n "5. Criar projeto... "
RESP=$(curl -s -X POST $BASE_URL/api/projects -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" -d '{"name":"Projeto Beta Teste","description":"Teste de integração"}')
if echo "$RESP" | grep -q '"agent_count": 7'; then echo "✅ OK (7 agentes)"; PASS=$((PASS+1)); else echo "❌ FALHA: $RESP"; FAIL=$((FAIL+1)); fi

# 6. List projects
echo -n "6. Listar projetos... "
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" $BASE_URL/api/projects)
if [ "$CODE" = "200" ]; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA ($CODE)"; FAIL=$((FAIL+1)); fi

# 7. List agents
echo -n "7. Listar agentes... "
CODE=$(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" $BASE_URL/api/projects/1/agents)
if [ "$CODE" = "200" ]; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA ($CODE)"; FAIL=$((FAIL+1)); fi

# 8. Create task
echo -n "8. Criar tarefa... "
RESP=$(curl -s -X POST $BASE_URL/api/projects/1/tasks -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" -d '{"title":"Teste de tarefa","description":"Descricao","priority":1}')
if echo "$RESP" | grep -q '"id"'; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA: $RESP"; FAIL=$((FAIL+1)); fi

# 9. Create API key
echo -n "9. Criar API Key... "
RESP=$(curl -s -X POST $BASE_URL/api/auth/api-keys -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" -d '{"name":"Chave Beta"}')
if echo "$RESP" | grep -q '"key"'; then echo "✅ OK"; PASS=$((PASS+1)); else echo "❌ FALHA: $RESP"; FAIL=$((FAIL+1)); fi

# 10. Rate limiting
echo -n "10. Rate limiting (20 RPM)... "
CODES=""
for i in $(seq 1 25); do
    CODES="$CODES $(curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $TOKEN" $BASE_URL/api/projects)"
done
if echo "$CODES" | grep -q "429"; then echo "✅ OK (429 detectado após 20 req)"; PASS=$((PASS+1)); else echo "⚠️  AVISO (não detectou 429)"; FAIL=$((FAIL+1)); fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "Resultado: $PASS passou, $FAIL falhou"
if [ $FAIL -eq 0 ]; then
    echo "✅ Todos os testes passaram!"
else
    echo "❌ Alguns testes falharam"
fi
echo "═══════════════════════════════════════════════════════════════"
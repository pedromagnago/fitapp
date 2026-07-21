# ---- Build (Vite) ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# O Vite embute as variaveis VITE_ no momento do BUILD.
# Os defaults abaixo sao as chaves PUBLICAS do Supabase (as mesmas que o
# site ja envia pro navegador). Da pra sobrescrever via build args no EasyPanel.
ARG VITE_SUPABASE_URL=https://msfpbnvouwevvhpjryou.supabase.co
ARG VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1zZnBibnZvdXdldnZocGpyeW91Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2MjE2MDEsImV4cCI6MjA5NTE5NzYwMX0.aKpSZ4mval_2HLJFbRnEmsy4qlAQvWvjnci0TDr57kw
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN npm run build

# ---- Serve (nginx) ----
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

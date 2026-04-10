# Build stage - 使用官方 Node.js Alpine 镜像（支持 ARM64 和 AMD64）
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Build the application (使用 esbuild 而非 terser)
RUN npm run build

# Production stage - 使用官方 Nginx Alpine 镜像（支持 ARM64 和 AMD64）
# nginx:alpine 官方镜像支持: linux/amd64, linux/arm64, linux/arm/v7, linux/arm/v6 等
FROM nginx:alpine

# Install curl for healthcheck and openssl for SSL cert generation
RUN apk add --no-cache curl openssl

# 生成自签名 SSL 证书（有效期 10 年，支持局域网 IP 访问）
RUN mkdir -p /etc/nginx/ssl && \
    openssl req -x509 -nodes -days 3650 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/key.pem \
    -out /etc/nginx/ssl/cert.pem \
    -subj "/C=CN/ST=Local/L=Local/O=Dev/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,DNS:*.local,IP:127.0.0.1,IP:0.0.0.0"

# Copy built files
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose ports (80 for redirect, 443 for HTTPS)
EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]

FROM node:20-alpine

# Install language runtimes
RUN apk add --no-cache python3 py3-pip openjdk17-jre gcc g++ musl-dev

WORKDIR /app

COPY package.json .
RUN npm install --production

COPY server.js .

# Create isolated execution directory
RUN mkdir -p /sandbox && chmod 777 /sandbox

# Non-root user for security
RUN addgroup -S runner && adduser -S runner -G runner
USER runner

EXPOSE 8001
CMD ["node", "server.js"]

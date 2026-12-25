FROM node:18-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

RUN pip3 install torch torchvision pillow --no-cache-dir --break-system-packages || pip3 install torch torchvision pillow --no-cache-dir

COPY . .

EXPOSE 5000
CMD ["node", "server.js"]

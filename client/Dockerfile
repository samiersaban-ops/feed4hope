FROM node:22-alpine

WORKDIR /app

# Install dependencies first so they are cached between builds
COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]

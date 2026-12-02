# Official Playwright image: Node + browsers + OS deps already installed.
# Keep the tag in step with @playwright/test in package.json.
ARG PLAYWRIGHT_VERSION=1.65.1
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble

WORKDIR /app
ENV CI=true \
    TEST_ENV=qa \
    TZ=Australia/Melbourne

# install dependencies first so this layer is cached between code changes
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# default: full suite; override with docker run ... npx playwright test --grep @sanity
CMD ["npx", "playwright", "test"]

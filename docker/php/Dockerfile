# Local stand-in for typical Apache + PHP hosting
FROM php:8.3-apache

RUN docker-php-ext-install pdo_mysql \
 && a2enmod rewrite headers \
 && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# Pass Docker environment variables through to PHP's getenv()
RUN echo 'variables_order = "EGPCS"' > /usr/local/etc/php/conf.d/feed4hope.ini

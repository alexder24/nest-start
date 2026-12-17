import { BadRequestException, type ValidationError } from '@nestjs/common';

const MAX_VALIDATION_MESSAGES = 50;
const CYRILLIC_PATTERN = /[а-яё]/i;

function translateConstraintMessage(
  key: string,
  text: string,
  propertyPath: string,
): string {
  switch (key) {
    case 'whitelistValidation':
      return `Поле ${propertyPath} не допускается`;
    case 'isObject':
      return 'Ожидался JSON-объект';
    case 'unknownValue':
      return 'Передано недопустимое значение';
    default:
      break;
  }

  if (CYRILLIC_PATTERN.test(text)) {
    return text;
  }

  const fallbackByConstraint: Record<string, string> = {
    isString: `Поле ${propertyPath} должно быть строкой`,
    isEmail: `Поле ${propertyPath} должно содержать корректный email`,
    isInt: `Поле ${propertyPath} должно быть целым числом`,
    min: `Значение поля ${propertyPath} меньше допустимого минимума`,
    max: `Значение поля ${propertyPath} больше допустимого максимума`,
    minLength: `Поле ${propertyPath} слишком короткое`,
    maxLength: `Поле ${propertyPath} слишком длинное`,
    matches: `Поле ${propertyPath} имеет неверный формат`,
  };

  return fallbackByConstraint[key] ?? `Некорректное значение поля ${propertyPath}`;
}

function collectValidationMessages(
  errors: ValidationError[],
  parentPath = '',
  messages: string[] = [],
): string[] {
  for (const error of errors) {
    if (messages.length >= MAX_VALIDATION_MESSAGES) {
      break;
    }

    const propertyPath = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;

    if (error.constraints) {
      for (const [key, text] of Object.entries(error.constraints)) {
        if (messages.length >= MAX_VALIDATION_MESSAGES) {
          break;
        }

        const translated = translateConstraintMessage(key, text, propertyPath);
        messages.push(
          parentPath && key !== 'whitelistValidation'
            ? `${propertyPath}: ${translated}`
            : translated,
        );
      }
    }

    if (error.children && error.children.length > 0) {
      collectValidationMessages(error.children, propertyPath, messages);
    }
  }

  return messages;
}

export function createValidationException(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException(collectValidationMessages(errors));
}

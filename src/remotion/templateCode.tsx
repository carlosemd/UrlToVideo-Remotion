import React from 'react';
import type {PresetProps} from './presets';
import type {ScriptCaption} from './schema';
import {TEMPLATE_ARGUMENT_NAMES, validateTemplateCode} from './templateValidation';

type TemplateFactory = (...args: unknown[]) => React.ReactNode;

const factories = new Map<string, TemplateFactory>();

const getFactory = (code: string): TemplateFactory => {
  const cached = factories.get(code);
  if (cached) {
    return cached;
  }
  const factory = new Function(...TEMPLATE_ARGUMENT_NAMES, `"use strict";\n${code}`) as TemplateFactory;
  factories.set(code, factory);
  return factory;
};

export const AiTemplate: React.FC<PresetProps & {code: string; captions: ScriptCaption[]}> = ({
  code,
  captions,
  ...props
}) => {
  const error = validateTemplateCode(code);
  if (error) {
    return <div style={{color: '#ff8a8a', fontSize: 32}}>Template IA inválido: {error}</div>;
  }

  const element = getFactory(code)(
    React,
    props.scene,
    props.theme,
    props.frame,
    props.durationInFrames,
    props.progress,
    props.settleProgress,
    props.enter,
    props.bodyEnter,
    captions,
  );
  return <>{element}</>;
};

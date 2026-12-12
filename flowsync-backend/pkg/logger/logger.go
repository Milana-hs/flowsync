package logger

import (
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
)

var log *zap.SugaredLogger

func Init(env string) {
	var cfg zap.Config
	if env == "production" {
		cfg = zap.NewProductionConfig()
	} else {
		cfg = zap.NewDevelopmentConfig()
		cfg.EncoderConfig.EncodeLevel = zapcore.CapitalColorLevelEncoder
	}
	base, err := cfg.Build()
	if err != nil {
		panic(err)
	}
	log = base.Sugar()
}

func Info(args ...interface{})                   { log.Info(args...) }
func Infof(template string, args ...interface{}) { log.Infof(template, args...) }
func Warn(args ...interface{})                   { log.Warn(args...) }
func Warnf(template string, args ...interface{}) { log.Warnf(template, args...) }
func Error(args ...interface{})                  { log.Error(args...) }
func Errorf(template string, args ...interface{}){ log.Errorf(template, args...) }
func Fatal(args ...interface{})                  { log.Fatal(args...) }
func Fatalf(template string, args ...interface{}){ log.Fatalf(template, args...) }
func Sync()                                      { _ = log.Sync() }
